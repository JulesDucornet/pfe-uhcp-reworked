import type { FormulationComputed, FormulationDraft, FreshConcreteMeasurements } from "../data/types";
import { isVolumeValid } from "./formulation";

export function validateExperimentInput(params: {
  draft: FormulationDraft;
  computed: FormulationComputed;
  measuredStrength?: number;
  predictedStrength?: number;
  freshConcrete?: FreshConcreteMeasurements;
}) {
  const warnings: string[] = [];
  const { draft, computed, measuredStrength, predictedStrength, freshConcrete } = params;

  if (!isVolumeValid(computed.totalVolume)) {
    warnings.push("Volume total hors plage 0,985-1,000 m3: verifier les densites et les masses saisies.");
  }
  if (computed.wc > 0 && computed.wc < 0.14) warnings.push("W/C tres faible: risque de forte sensibilite a la rheologie et a la dispersion.");
  if (computed.wc > 0.45) warnings.push("W/C eleve pour une formulation UHPC: la porosite finale peut augmenter fortement.");
  if (computed.wl > 0 && computed.wl < 0.10) warnings.push("W/L tres faible: la formulation peut etre hors domaine des donnees initiales.");
  if (computed.wl > 0.32) warnings.push("W/L eleve: verifier l'objectif de resistance et la coherence du dosage en liant.");
  if (draft.masses.ciment < 250 && computed.totalMass > 0) warnings.push("Dosage ciment tres faible par rapport au domaine principal observe.");
  if (draft.masses.ciment > 1700) warnings.push("Dosage ciment tres eleve: risque d'extrapolation et de volume incoherent.");
  if (draft.masses.super > 0 && computed.liant > 0 && draft.masses.super / computed.liant > 0.05) {
    warnings.push("Dosage superplastifiant superieur a 5% du liant: verifier l'unite et la fiche technique.");
  }
  if (draft.masses.fibres > 240) warnings.push("Dosage en fibres metalliques tres eleve: verifier la maniabilite et le domaine experimental.");
  if (draft.masses.fibres_org > 10) warnings.push("Dosage en fibres organiques eleve: verifier l'unite et la dispersion.");
  if (freshConcrete?.airContentPct && freshConcrete.airContentPct > 6) {
    warnings.push("Teneur en air elevee: elle peut expliquer une baisse de resistance par rapport a la prediction.");
  }
  if (freshConcrete?.freshDensityKgM3 && computed.totalMass > 0) {
    const densityGap = Math.abs(freshConcrete.freshDensityKgM3 - computed.totalMass);
    if (densityGap > 180) {
      warnings.push("Masse volumique du beton frais eloignee de la masse theorique: verifier air, eau, pertes ou volume reel.");
    }
  }
  if (freshConcrete?.segregation === "oui") warnings.push("Segregation observee: la resistance mesuree peut etre peu representative de la formulation nominale.");
  if (freshConcrete?.bleeding === "oui") warnings.push("Ressuage observe: risque de gradient d'eau local et de dispersion mecanique.");
  if (measuredStrength && predictedStrength) {
    const abs = Math.abs(measuredStrength - predictedStrength);
    const rel = (abs / Math.max(1, measuredStrength)) * 100;
    if (abs > 20 || rel > 18) {
      warnings.push("Resistance mesuree tres eloignee de la prediction: verifier age, cure, geometrie, compactage et saisie.");
    }
  }
  if (computed.domainWarnings.length > 0) {
    warnings.push("Formulation hors domaine observe sur au moins une variable: interpretation en extrapolation.");
  }
  if (!measuredStrength) {
    warnings.push("Resistance mesuree absente: la donnee ne peut pas calibrer le moteur adaptatif.");
  }

  return [...warnings, ...computed.domainWarnings];
}

export function computeMechanicalErrors(measured: number, predicted?: number) {
  if (!Number.isFinite(measured) || !Number.isFinite(predicted ?? NaN)) {
    return { absoluteError: undefined, relativeErrorPct: undefined };
  }
  const absoluteError = Math.abs(measured - (predicted as number));
  const relativeErrorPct = (absoluteError / Math.max(1, Math.abs(measured))) * 100;
  return { absoluteError, relativeErrorPct };
}

