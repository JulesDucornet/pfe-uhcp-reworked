import type {
  FormulationDraft,
  FormulationMasses,
  FormulationSlot,
  MaterialCategory,
  MaterialDefinition,
  SelectedMaterials,
} from "./types";

export const formulationSlots: Array<{
  slot: FormulationSlot;
  label: string;
  category: MaterialCategory;
  modelNote: string;
}> = [
  {
    slot: "ciment",
    label: "Ciment",
    category: "Ciments",
    modelNote: "Variable explicite du modèle initial.",
  },
  {
    slot: "filler",
    label: "Filler",
    category: "Fillers",
    modelNote: "Agrégé dans la masse de liant.",
  },
  {
    slot: "cendre",
    label: "Cendre volante",
    category: "Cendres volantes",
    modelNote: "Agrégée dans la masse de liant.",
  },
  {
    slot: "sable",
    label: "Sable",
    category: "Sables",
    modelNote: "Agrégé dans le ratio G/L.",
  },
  {
    slot: "gravillons",
    label: "Gravillons",
    category: "Gravillons",
    modelNote: "Agrégé dans le ratio G/L.",
  },
  {
    slot: "eau",
    label: "Eau",
    category: "Eau",
    modelNote: "Utilisée dans W/C et W/L.",
  },
  {
    slot: "super",
    label: "Superplastifiant",
    category: "Superplastifiants",
    modelNote: "Pris en compte dans masse et volume.",
  },
  {
    slot: "fibres",
    label: "Fibres métalliques",
    category: "Fibres métalliques",
    modelNote: "Variable explicite du modèle initial.",
  },
  {
    slot: "fibres_org",
    label: "Fibres organiques",
    category: "Fibres organiques",
    modelNote: "Variable explicite du modèle initial.",
  },
  {
    slot: "addition",
    label: "Addition / adjuvant",
    category: "Additions / adjuvants",
    modelNote: "Influence directe via masse, volume et liant si active comme addition minérale.",
  },
  {
    slot: "autre",
    label: "Autre matériau",
    category: "Autres matériaux",
    modelNote: "Pris en compte dans masse et volume; hors variables explicites du modèle initial.",
  },
];

const addedAt = "2026-06-10";

export const defaultMaterials: MaterialDefinition[] = [
  {
    id: "mat-cem-i-52-5",
    name: "Ciment CEM I 52.5",
    category: "Ciments",
    slot: "ciment",
    density: 3100,
    role: "Liant hydraulique principal",
    classType: "CEM I 52.5",
    dosageMin: 300,
    dosageMax: 1600,
    unit: "kg/m³",
    notes: "Matériau de référence pour la variable Ciment du modèle initial.",
    source: "Base projet initiale",
    addedAt,
    active: true,
    builtin: true,
    countsAsBinder: true,
  },
  {
    id: "mat-cem-ii",
    name: "Ciment CEM II",
    category: "Ciments",
    slot: "ciment",
    density: 3050,
    role: "Liant hydraulique principal",
    classType: "CEM II",
    unit: "kg/m³",
    notes: "Sous-type agrégé dans la variable Ciment; les essais ajoutés améliorent le modèle adaptatif.",
    source: "Catalogue local",
    addedAt,
    active: true,
    builtin: true,
    countsAsBinder: true,
  },
  {
    id: "mat-ciment-bas-carbone",
    name: "Ciment bas carbone",
    category: "Ciments",
    slot: "ciment",
    density: 3000,
    role: "Liant principal expérimental",
    classType: "Bas carbone",
    unit: "kg/m³",
    notes: "Hors connaissance spécifique des modèles initiaux tant qu'aucun essai utilisateur n'est ajouté.",
    source: "Catalogue local",
    addedAt,
    active: true,
    builtin: true,
    countsAsBinder: true,
  },
  {
    id: "mat-filler-calcaire",
    name: "Filler calcaire",
    category: "Fillers",
    slot: "filler",
    density: 2700,
    role: "Addition fine et correction granulaire",
    granulometry: "Poudre fine",
    unit: "kg/m³",
    source: "Base projet initiale",
    addedAt,
    active: true,
    builtin: true,
    countsAsBinder: true,
  },
  {
    id: "mat-cendre-classe-f",
    name: "Cendre volante classe F",
    category: "Cendres volantes",
    slot: "cendre",
    density: 2800,
    role: "Addition minérale pouzzolanique",
    classType: "Classe F",
    unit: "kg/m³",
    source: "Base projet initiale",
    addedAt,
    active: true,
    builtin: true,
    countsAsBinder: true,
  },
  {
    id: "mat-sable-siliceux",
    name: "Sable siliceux fin",
    category: "Sables",
    slot: "sable",
    density: 2550,
    role: "Granulat fin",
    granulometry: "0/2 mm",
    unit: "kg/m³",
    source: "Base projet initiale",
    addedAt,
    active: true,
    builtin: true,
  },
  {
    id: "mat-gravillons-basalte",
    name: "Gravillons concassés",
    category: "Gravillons",
    slot: "gravillons",
    density: 2550,
    role: "Granulat grossier",
    granulometry: "2/8 mm",
    unit: "kg/m³",
    source: "Base projet initiale",
    addedAt,
    active: true,
    builtin: true,
  },
  {
    id: "mat-eau-potable",
    name: "Eau potable",
    category: "Eau",
    slot: "eau",
    density: 1000,
    role: "Eau de gâchage",
    unit: "kg/m³",
    source: "Base projet initiale",
    addedAt,
    active: true,
    builtin: true,
  },
  {
    id: "mat-super-polycarboxylate",
    name: "Superplastifiant PCE",
    category: "Superplastifiants",
    slot: "super",
    density: 1100,
    role: "Adjuvant réducteur d'eau",
    classType: "Polycarboxylate",
    unit: "kg/m³",
    source: "Base projet initiale",
    addedAt,
    active: true,
    builtin: true,
  },
  {
    id: "mat-fibres-acier",
    name: "Fibres métalliques acier",
    category: "Fibres métalliques",
    slot: "fibres",
    density: 7850,
    role: "Renfort fibre métallique",
    modulus: 200000,
    unit: "kg/m³",
    source: "Base projet initiale",
    addedAt,
    active: true,
    builtin: true,
  },
  {
    id: "mat-fibres-polypropylene",
    name: "Fibres organiques polypropylène",
    category: "Fibres organiques",
    slot: "fibres_org",
    density: 1200,
    role: "Renfort fibre organique",
    modulus: 3500,
    unit: "kg/m³",
    source: "Base projet initiale",
    addedAt,
    active: true,
    builtin: true,
  },
  {
    id: "mat-fumee-silice",
    name: "Fumée de silice",
    category: "Additions / adjuvants",
    slot: "addition",
    density: 2200,
    role: "Addition minérale réactive",
    granulometry: "Ultrafine",
    unit: "kg/m³",
    notes: "Comptée dans le liant si utilisée.",
    source: "Catalogue local",
    addedAt,
    active: true,
    builtin: true,
    countsAsBinder: true,
  },
  {
    id: "mat-air-occlus",
    name: "Air entraîné / vide",
    category: "Autres matériaux",
    slot: "autre",
    density: 1,
    role: "Volume non solide déclaré",
    unit: "kg/m³",
    notes: "À utiliser avec prudence; n'est pas une variable du modèle initial.",
    source: "Catalogue local",
    addedAt,
    active: false,
    builtin: true,
  },
];

export const emptyMasses = (): FormulationMasses =>
  Object.fromEntries(formulationSlots.map(({ slot }) => [slot, 0])) as FormulationMasses;

export const createSelectedMaterials = (materials: MaterialDefinition[]): SelectedMaterials =>
  Object.fromEntries(
    formulationSlots.map(({ slot }) => {
      const selected = materials.find((material) => material.slot === slot && material.active);
      return [slot, selected?.id ?? ""];
    }),
  ) as SelectedMaterials;

export const createEmptyDraft = (materials: MaterialDefinition[]): FormulationDraft => ({
  masses: emptyMasses(),
  selectedMaterials: createSelectedMaterials(materials),
});

export const buildMaterialCatalog = (
  userMaterials: MaterialDefinition[],
  disabledBuiltinMaterialIds: string[],
): MaterialDefinition[] => [
  ...defaultMaterials.map((material) => ({
    ...material,
    active: material.active && !disabledBuiltinMaterialIds.includes(material.id),
  })),
  ...userMaterials,
];

export const findMaterial = (
  materials: MaterialDefinition[],
  materialId: string | undefined,
  slot: FormulationSlot,
): MaterialDefinition | undefined =>
  materials.find((material) => material.id === materialId) ??
  materials.find((material) => material.slot === slot && material.active);

export const slotLabel = (slot: FormulationSlot) =>
  formulationSlots.find((item) => item.slot === slot)?.label ?? slot;
