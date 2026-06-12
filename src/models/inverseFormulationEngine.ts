import { baseAppData } from "../data/baseDataset";
import type { FormulationDraft, InverseProposal, MaterialDefinition } from "../data/types";
import { computeFormulation, draftFromDatasetRow, normalizeAggregatesToVolume } from "./formulation";
import { predictAll } from "./predictionEngine";
import type { AdaptivePoint } from "./predictionEngine";

function cloneDraft(draft: FormulationDraft): FormulationDraft {
  return { selectedMaterials: { ...draft.selectedMaterials }, masses: { ...draft.masses } };
}

function proposalConfidence(delta: number, computedWarnings: number, domainWarnings: number, target: number) {
  const errorPenalty = Math.min(55, (Math.abs(delta) / Math.max(1, target)) * 180);
  const warningPenalty = computedWarnings * 7 + domainWarnings * 5;
  return Math.max(15, Math.min(96, 92 - errorPenalty - warningPenalty));
}

function scoreProposal(proposal: InverseProposal, cementPenalty = 0) {
  const volumePenalty = Math.abs(0.9925 - proposal.computed.totalVolume) * 90;
  return Math.abs(proposal.delta) + volumePenalty + proposal.computed.domainWarnings.length * 4 + cementPenalty;
}

function makeProposal(
  title: string,
  strategy: string,
  draft: FormulationDraft,
  target: number,
  materials: MaterialDefinition[],
  adaptivePoints: AdaptivePoint[],
): InverseProposal {
  const normalized = normalizeAggregatesToVolume(draft, materials);
  const computed = computeFormulation(normalized, materials);
  const predictions = predictAll(computed, adaptivePoints);
  const delta = predictions.recommendedValue - target;
  const warnings = [...computed.warnings, ...computed.domainWarnings];
  return {
    id: `${title}-${Math.random().toString(36).slice(2)}`,
    title,
    strategy,
    formulation: normalized,
    computed,
    predictions,
    target,
    delta,
    confidence: proposalConfidence(delta, computed.warnings.length, computed.domainWarnings.length, target),
    warnings,
  };
}

function interpolateDraft(a: FormulationDraft, b: FormulationDraft, weightA: number): FormulationDraft {
  const draft = cloneDraft(a);
  for (const key of Object.keys(draft.masses) as Array<keyof FormulationDraft["masses"]>) {
    draft.masses[key] = a.masses[key] * weightA + b.masses[key] * (1 - weightA);
  }
  return draft;
}

export function generateInverseProposals(
  target: number,
  selectedMaterials: FormulationDraft["selectedMaterials"],
  materials: MaterialDefinition[],
  adaptivePoints: AdaptivePoint[],
): InverseProposal[] {
  const rows = [...baseAppData.datasetRows].sort(
    (a, b) => Math.abs(a["fc (MPa)"] - target) - Math.abs(b["fc (MPa)"] - target),
  );
  const closeRows = rows.slice(0, 32);
  const rawDrafts = closeRows.map((row) => draftFromDatasetRow(row, selectedMaterials));

  if (closeRows.length >= 2) {
    const low = closeRows.find((row) => row["fc (MPa)"] <= target) ?? closeRows[0];
    const high = closeRows.find((row) => row["fc (MPa)"] >= target) ?? closeRows[1];
    if (low && high && low !== high) {
      const span = Math.max(1e-6, high["fc (MPa)"] - low["fc (MPa)"]);
      const weightLow = Math.max(0, Math.min(1, (high["fc (MPa)"] - target) / span));
      rawDrafts.unshift(interpolateDraft(draftFromDatasetRow(low, selectedMaterials), draftFromDatasetRow(high, selectedMaterials), weightLow));
    }
  }

  const candidates = rawDrafts.flatMap((draft, index) => {
    const variants = [draft];
    if (index < 12) {
      const lessCement = cloneDraft(draft);
      lessCement.masses.ciment *= 0.94;
      lessCement.masses.filler += draft.masses.ciment * 0.06;
      variants.push(lessCement);

      const fiberBoost = cloneDraft(draft);
      fiberBoost.masses.fibres = Math.max(fiberBoost.masses.fibres, 78);
      variants.push(fiberBoost);

      const noFiber = cloneDraft(draft);
      noFiber.masses.fibres = 0;
      noFiber.masses.fibres_org = 0;
      variants.push(noFiber);
    }
    return variants;
  });

  const proposals = candidates
    .map((candidate, index) =>
      makeProposal(
        index === 0 ? "Formulation la plus proche" : "Candidat calcule",
        "Recherche par proximite dans la base experimentale, normalisation du volume, puis prediction locale.",
        candidate,
        target,
        materials,
        adaptivePoints,
      ),
    )
    .sort((a, b) => scoreProposal(a) - scoreProposal(b));

  const unique = new Map<string, InverseProposal>();
  const add = (proposal: InverseProposal | undefined, title: string, strategy: string) => {
    if (!proposal) return;
    const key = [
      Math.round(proposal.formulation.masses.ciment),
      Math.round(proposal.formulation.masses.fibres),
      Math.round(proposal.formulation.masses.filler),
      Math.round(proposal.formulation.masses.eau),
    ].join("-");
    if (!unique.has(key)) unique.set(key, { ...proposal, title, strategy });
  };

  add(proposals[0], "Formulation la plus proche", "Meilleur compromis trouve parmi les formulations proches de la cible.");
  add(
    proposals
      .slice(0, 24)
      .sort((a, b) => scoreProposal(a) + Math.abs(a.computed.wc - 0.24) * 6 - (scoreProposal(b) + Math.abs(b.computed.wc - 0.24) * 6))[0],
    "Formulation optimisee equilibree",
    "Selection multi-critere: proximite cible, volume, ratios et domaine observe.",
  );
  add(
    proposals
      .filter((proposal) => Math.abs(proposal.delta) <= 12)
      .sort((a, b) => a.formulation.masses.ciment - b.formulation.masses.ciment)[0] ?? proposals.sort((a, b) => a.formulation.masses.ciment - b.formulation.masses.ciment)[0],
    "Moins de ciment possible",
    "Recherche d'une variante a ciment reduit tout en restant proche de la resistance cible.",
  );
  add(
    proposals.filter((proposal) => proposal.formulation.masses.fibres > 0).sort((a, b) => scoreProposal(a) - scoreProposal(b))[0],
    "Avec fibres metalliques",
    "Variante conservant ou introduisant des fibres metalliques lorsque le domaine proche le permet.",
  );
  add(
    proposals.filter((proposal) => proposal.formulation.masses.fibres === 0 && proposal.formulation.masses.fibres_org === 0).sort((a, b) => scoreProposal(a) - scoreProposal(b))[0],
    "Sans fibres si possible",
    "Variante sans fibres, proposee seulement si une formulation proche existe dans le domaine observe.",
  );

  return [...unique.values()].slice(0, 6);
}

