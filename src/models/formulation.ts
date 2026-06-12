import { baseAppData } from "../data/baseDataset";
import { findMaterial, formulationSlots } from "../data/materials";
import type {
  FormulationComputed,
  FormulationDraft,
  FormulationSlot,
  LegacyDatasetRow,
  MaterialDefinition,
} from "../data/types";

const featureRanges = baseAppData.featureCols.map((feature) => {
  const values = baseAppData.datasetRows.map((row) => Number(row[feature as keyof LegacyDatasetRow]));
  return {
    feature,
    min: Math.min(...values),
    max: Math.max(...values),
  };
});

export const isVolumeValid = (volume: number) => volume >= 0.985 && volume <= 1.0;

export function computeFormulation(
  draft: FormulationDraft,
  materials: MaterialDefinition[],
): FormulationComputed {
  let totalMass = 0;
  let totalVolume = 0;
  const warnings: string[] = [];

  for (const { slot } of formulationSlots) {
    const mass = Math.max(0, Number(draft.masses[slot]) || 0);
    const material = findMaterial(materials, draft.selectedMaterials[slot], slot);
    if (!material && mass > 0) {
      warnings.push(`Aucun matériau actif sélectionné pour ${slot}.`);
      continue;
    }
    if (material && mass > 0) {
      totalMass += mass;
      totalVolume += mass / material.density;
    }
  }

  const binderSlots: FormulationSlot[] = ["ciment", "filler", "cendre", "addition"];
  const liant = binderSlots.reduce((sum, slot) => {
    const material = findMaterial(materials, draft.selectedMaterials[slot], slot);
    if (slot === "addition" && !material?.countsAsBinder) return sum;
    return sum + (Number(draft.masses[slot]) || 0);
  }, 0);

  const granulats = (Number(draft.masses.sable) || 0) + (Number(draft.masses.gravillons) || 0);
  const ciment = Number(draft.masses.ciment) || 0;
  const eau = Number(draft.masses.eau) || 0;
  const wc = ciment > 0 ? eau / ciment : 0;
  const wl = liant > 0 ? eau / liant : 0;
  const gl = liant > 0 ? granulats / liant : 0;
  const vector = [
    ciment,
    Number(draft.masses.fibres) || 0,
    Number(draft.masses.fibres_org) || 0,
    liant,
    wc,
    wl,
    gl,
  ];

  if (totalVolume > 0 && !isVolumeValid(totalVolume)) {
    warnings.push(`Volume hors plage: ${totalVolume.toFixed(4)} m³, attendu entre 0,985 et 1,000 m³.`);
  }

  const domainWarnings = vector.flatMap((value, index) => {
    const range = featureRanges[index];
    if (!range) return [];
    const margin = Math.max(1e-9, (range.max - range.min) * 0.04);
    if (value < range.min - margin) {
      return [`${range.feature} sous le domaine observé (${value.toFixed(3)} < ${range.min.toFixed(3)}).`];
    }
    if (value > range.max + margin) {
      return [`${range.feature} au-dessus du domaine observé (${value.toFixed(3)} > ${range.max.toFixed(3)}).`];
    }
    return [];
  });

  return { totalMass, totalVolume, liant, granulats, wc, wl, gl, vector, warnings, domainWarnings };
}

export function draftFromDatasetRow(
  row: LegacyDatasetRow,
  selectedMaterials: FormulationDraft["selectedMaterials"],
): FormulationDraft {
  const liant = Number(row.Liant) || 0;
  const ciment = Number(row["Ciment (kg/m³)"]) || 0;
  const filler = Math.max(0, liant - ciment);
  const granulats = Math.max(0, (Number(row["G/L"]) || 0) * liant);
  return {
    selectedMaterials: { ...selectedMaterials },
    masses: {
      ciment,
      filler,
      cendre: 0,
      sable: granulats * 0.55,
      gravillons: granulats * 0.45,
      eau: (Number(row["W/L"]) || 0) * liant,
      super: 0,
      fibres: Number(row["Fibres métalliques (kg/m³)"]) || 0,
      fibres_org: Number(row["Fibres organiques (kg/m³)"]) || 0,
      addition: 0,
      autre: 0,
    },
  };
}

export function normalizeAggregatesToVolume(
  draft: FormulationDraft,
  materials: MaterialDefinition[],
  targetVolume = 0.9925,
): FormulationDraft {
  const copy: FormulationDraft = {
    selectedMaterials: { ...draft.selectedMaterials },
    masses: { ...draft.masses },
  };
  const current = computeFormulation(copy, materials);
  const sandMaterial = findMaterial(materials, copy.selectedMaterials.sable, "sable");
  const gravelMaterial = findMaterial(materials, copy.selectedMaterials.gravillons, "gravillons");
  if (!sandMaterial || !gravelMaterial) return copy;
  const aggregateMass = copy.masses.sable + copy.masses.gravillons;
  const sandShare = aggregateMass > 0 ? copy.masses.sable / aggregateMass : 0.55;
  const densityTerm = sandShare / sandMaterial.density + (1 - sandShare) / gravelMaterial.density;
  const nonAggregateVolume =
    current.totalVolume - copy.masses.sable / sandMaterial.density - copy.masses.gravillons / gravelMaterial.density;
  const desiredAggregateMass = Math.max(0, (targetVolume - nonAggregateVolume) / densityTerm);
  copy.masses.sable = desiredAggregateMass * sandShare;
  copy.masses.gravillons = desiredAggregateMass * (1 - sandShare);
  return copy;
}

export function roundDraftMasses(draft: FormulationDraft, decimals = 2): FormulationDraft {
  const factor = 10 ** decimals;
  return {
    selectedMaterials: { ...draft.selectedMaterials },
    masses: Object.fromEntries(
      Object.entries(draft.masses).map(([slot, value]) => [slot, Math.round(Number(value) * factor) / factor]),
    ) as FormulationDraft["masses"],
  };
}

export function materialSnapshot(draft: FormulationDraft, materials: MaterialDefinition[]) {
  return formulationSlots.map(({ slot }) => {
    const material = findMaterial(materials, draft.selectedMaterials[slot], slot);
    return {
      slot,
      materialId: material?.id ?? "",
      materialName: material?.name ?? "Non renseigné",
      density: material?.density ?? 0,
    };
  });
}
