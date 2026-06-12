export type LegacyMaterialKey =
  | "ciment"
  | "filler"
  | "cendre"
  | "sable"
  | "gravillons"
  | "eau"
  | "super"
  | "fibres"
  | "fibres_org";

export type FormulationSlot = LegacyMaterialKey | "addition" | "autre";

export type MaterialCategory =
  | "Ciments"
  | "Fillers"
  | "Cendres volantes"
  | "Sables"
  | "Gravillons"
  | "Eau"
  | "Superplastifiants"
  | "Fibres métalliques"
  | "Fibres organiques"
  | "Additions / adjuvants"
  | "Autres matériaux";

export type UserDataSource =
  | "base initiale"
  | "prediction testee"
  | "essai laboratoire"
  | "saisie manuelle"
  | "import Excel/CSV";

export type ModelKey = "knn" | "xgb" | "rf" | "adaptive";

export interface LegacyDatasetRow {
  "Ciment (kg/m³)": number;
  "Fibres métalliques (kg/m³)": number;
  "Fibres organiques (kg/m³)": number;
  Liant: number;
  "W/C": number;
  "W/L": number;
  "G/L": number;
  "fc (MPa)": number;
  index: number;
}

export interface XgbTreeNode {
  nodeid: number;
  depth?: number;
  split?: string;
  split_condition?: number;
  yes?: number;
  no?: number;
  missing?: number;
  leaf?: number;
  children?: XgbTreeNode[];
}

export interface RandomForestTree {
  children_left: number[];
  children_right: number[];
  feature: number[];
  threshold: number[];
  value: number[];
}

export interface LegacyAppData {
  featureCols: string[];
  targetCol: string;
  densities: Record<LegacyMaterialKey, number>;
  materials: Array<{ label: string; key: LegacyMaterialKey; density: number }>;
  datasetRows: LegacyDatasetRow[];
  corrLabels: string[];
  corr: number[][];
  metrics: Record<"knn" | "xgb" | "rf", { label: string; r2: number; rmse: number; mae: number }>;
  testPredictions: Record<"knn" | "xgb" | "rf", Array<{ actual: number; predicted: number }>>;
  models: {
    knn: { n_neighbors: number; X: number[][]; y: number[] };
    xgb: { baseScore: number; trees: XgbTreeNode[] };
    rf: { trees: RandomForestTree[] };
  };
}

export interface MaterialDefinition {
  id: string;
  name: string;
  category: MaterialCategory;
  slot: FormulationSlot;
  density: number;
  role: string;
  modulus?: number;
  granulometry?: string;
  classType?: string;
  dosageMin?: number;
  dosageMax?: number;
  unit: string;
  notes?: string;
  source?: string;
  addedAt: string;
  active: boolean;
  builtin: boolean;
  countsAsBinder?: boolean;
}

export type FormulationMasses = Record<FormulationSlot, number>;
export type SelectedMaterials = Record<FormulationSlot, string>;

export interface FormulationDraft {
  masses: FormulationMasses;
  selectedMaterials: SelectedMaterials;
}

export interface FormulationComputed {
  totalMass: number;
  totalVolume: number;
  liant: number;
  granulats: number;
  wc: number;
  wl: number;
  gl: number;
  vector: number[];
  warnings: string[];
  domainWarnings: string[];
}

export type TestAgePreset = "1j" | "3j" | "7j" | "28j" | "56j" | "90j" | "personnalise";

export interface ExperimentIdentification {
  name?: string;
  formulationDate?: string;
  castingDate?: string;
  compressionTestDate?: string;
  ageLabel?: TestAgePreset;
  concreteAgeDays?: number;
  operator?: string;
  group?: string;
}

export interface FreshConcreteMeasurements {
  slumpMm?: number;
  slumpFlowMm?: number;
  t500Seconds?: number;
  freshDensityKgM3?: number;
  concreteTemperatureC?: number;
  ambientTemperatureC?: number;
  ambientHumidityPct?: number;
  airContentPct?: number;
  segregation?: "oui" | "non" | "indetermine";
  bleeding?: "oui" | "non" | "indetermine";
  workability?: "tres ferme" | "ferme" | "plastique" | "fluide" | "tres fluide" | "autoplacant";
  mixingTimeSeconds?: number;
  timeToMoldingMinutes?: number;
  specimenType?: "cylindre" | "cube" | "prisme" | "autre";
  specimenDimensions?: string;
  compactionMode?: "aucune" | "table vibrante" | "aiguille vibrante" | "damage manuel" | "autre";
  curingConditions?: "eau" | "chambre humide" | "air ambiant" | "autre";
  curingTemperatureC?: number;
  anomalyComment?: string;
}

export interface MechanicalMeasurements {
  measuredCompressiveStrength: number;
  predictedBeforeTest?: number;
  predictionModel?: string;
  absoluteError?: number;
  relativeErrorPct?: number;
}

export interface PredictionResult {
  key: ModelKey;
  label: string;
  value: number;
  confidence?: number;
  details?: string;
}

export interface PredictionBundle {
  predictions: PredictionResult[];
  referenceAverage: number;
  adaptiveValue: number;
  recommendedValue: number;
}

export interface UserExperiment {
  id: string;
  createdAt: string;
  identification?: ExperimentIdentification;
  freshConcrete?: FreshConcreteMeasurements;
  mechanical?: MechanicalMeasurements;
  testDate?: string;
  comment?: string;
  source: UserDataSource;
  active: boolean;
  formulation: FormulationDraft;
  materialSnapshot: Array<{ slot: FormulationSlot; materialId: string; materialName: string; density: number }>;
  computed: FormulationComputed;
  predictedStrength: number;
  measuredStrength: number;
  validationWarnings?: string[];
}

export interface SimulationRecord {
  id: string;
  createdAt: string;
  source?: "simulation";
  status?: "unvalidated" | "validated" | "converted_to_experiment";
  modelUsed: string;
  formulation: FormulationDraft;
  materialSnapshot?: Array<{ slot: FormulationSlot; materialId: string; materialName: string; density: number }>;
  computed: FormulationComputed;
  predictions: PredictionResult[];
  recommendedStrength: number;
  confidence?: number;
  warnings?: string[];
  measuredStrength?: number;
  comment?: string;
}

export interface LocalDatabaseState {
  version: 1;
  materials: MaterialDefinition[];
  disabledBuiltinMaterialIds: string[];
  experiments: UserExperiment[];
  simulations: SimulationRecord[];
}

export interface InverseProposal {
  id: string;
  title: string;
  strategy: string;
  formulation: FormulationDraft;
  computed: FormulationComputed;
  predictions: PredictionBundle;
  target: number;
  delta: number;
  confidence: number;
  warnings: string[];
}
