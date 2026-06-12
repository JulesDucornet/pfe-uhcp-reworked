import { baseAppData } from "../data/baseDataset";
import { createSelectedMaterials } from "../data/materials";
import type {
  FormulationComputed,
  FormulationDraft,
  FreshConcreteMeasurements,
  LocalDatabaseState,
  MaterialDefinition,
  MechanicalMeasurements,
  PredictionResult,
  SimulationRecord,
  UserExperiment,
} from "../data/types";
import type { AnalyticsModel } from "./analytics";
import { computeFormulation, draftFromDatasetRow, materialSnapshot } from "./formulation";
import { predictAll, predictKNNReference, predictRF, predictXGB, type AdaptivePoint } from "./predictionEngine";

export type ChartRecordSource = "base" | "simulation" | "user_experiment" | "import";

export interface FormulationRecord {
  id: string;
  source: ChartRecordSource;
  label: string;
  createdAt?: string;
  ageLabel?: string;
  formulation: FormulationDraft;
  materialSnapshot: ReturnType<typeof materialSnapshot>;
  computed: FormulationComputed;
  vector: number[];
  predictedStrength?: number;
  measuredStrength?: number;
  modelUsed?: string;
  predictions?: PredictionResult[];
  confidence?: number;
  warnings?: string[];
  comment?: string;
  status?: SimulationRecord["status"];
  identification?: UserExperiment["identification"];
  freshConcrete?: FreshConcreteMeasurements;
  mechanical?: MechanicalMeasurements;
}

export interface ChartPoint {
  id: string;
  source: ChartRecordSource;
  sourceLabel: string;
  label: string;
  x: number;
  y: number;
  xMetric: string;
  yMetric: string;
  fullData: FormulationRecord;
  ageLabel?: string;
  residual?: number;
  absoluteError?: number;
  relativeErrorPct?: number;
  vector?: number[];
}

const sourceLabels: Record<ChartRecordSource, string> = {
  base: "Base initiale",
  simulation: "Simulation",
  user_experiment: "Expérience utilisateur",
  import: "Import",
};

function vectorFromBaseRow(row: (typeof baseAppData.datasetRows)[number]) {
  return baseAppData.featureCols.map((feature) => Number(row[feature as keyof typeof row]));
}

function predictionForVector(model: AnalyticsModel, vector: number[], adaptivePoints: AdaptivePoint[]) {
  if (model === "knn") return predictKNNReference(vector);
  if (model === "xgb") return predictXGB(vector);
  if (model === "rf") return predictRF(vector);
  const computed: FormulationComputed = {
    vector,
    totalMass: 0,
    totalVolume: 0.9925,
    liant: vector[3],
    granulats: vector[6] * vector[3],
    wc: vector[4],
    wl: vector[5],
    gl: vector[6],
    warnings: [],
    domainWarnings: [],
  };
  const bundle = predictAll(computed, adaptivePoints);
  return model === "adaptive" ? bundle.adaptiveValue : bundle.recommendedValue;
}

function makePredictionError(predicted: number | undefined, measured: number | undefined) {
  if (!Number.isFinite(predicted) || !Number.isFinite(measured)) return {};
  const residual = (predicted as number) - (measured as number);
  const absoluteError = Math.abs(residual);
  const relativeErrorPct = (absoluteError / Math.max(1, Math.abs(measured as number))) * 100;
  return { residual, absoluteError, relativeErrorPct };
}

function baseRecords(materials: MaterialDefinition[], model: AnalyticsModel, adaptivePoints: AdaptivePoint[]): FormulationRecord[] {
  const selectedMaterials = createSelectedMaterials(materials);
  return baseAppData.datasetRows.map((row) => {
    const formulation = draftFromDatasetRow(row, selectedMaterials);
    const computed = computeFormulation(formulation, materials);
    const vector = vectorFromBaseRow(row);
    return {
      id: `base-${row.index}`,
      source: "base",
      label: `Base #${row.index}`,
      formulation,
      materialSnapshot: materialSnapshot(formulation, materials),
      computed: { ...computed, vector },
      vector,
      predictedStrength: predictionForVector(model, vector, adaptivePoints),
      measuredStrength: Number(row["fc (MPa)"]),
      modelUsed: model,
      warnings: [...computed.warnings, ...computed.domainWarnings],
    };
  });
}

function experimentRecord(
  experiment: UserExperiment,
  model: AnalyticsModel,
  adaptivePoints: AdaptivePoint[],
): FormulationRecord {
  const vector = experiment.computed.vector;
  const predictedStrength =
    model === "ensemble"
      ? experiment.predictedStrength || predictionForVector(model, vector, adaptivePoints)
      : predictionForVector(model, vector, adaptivePoints);
  return {
    id: experiment.id,
    source: experiment.source === "import Excel/CSV" ? "import" : "user_experiment",
    label: experiment.identification?.name || experiment.id,
    createdAt: experiment.createdAt,
    ageLabel: experiment.identification?.ageLabel ?? "non renseigné",
    formulation: experiment.formulation,
    materialSnapshot: experiment.materialSnapshot,
    computed: experiment.computed,
    vector,
    predictedStrength,
    measuredStrength: experiment.measuredStrength,
    modelUsed: model,
    confidence: undefined,
    warnings: experiment.validationWarnings ?? [...experiment.computed.warnings, ...experiment.computed.domainWarnings],
    comment: experiment.comment,
    identification: experiment.identification,
    freshConcrete: experiment.freshConcrete,
    mechanical: experiment.mechanical,
  };
}

function simulationRecord(simulation: SimulationRecord): FormulationRecord {
  const modelUsed = typeof simulation.modelUsed === "string" ? simulation.modelUsed : "recommended";
  return {
    id: simulation.id,
    source: "simulation",
    label: `Simulation ${new Date(simulation.createdAt).toLocaleString("fr-FR")}`,
    createdAt: simulation.createdAt,
    formulation: simulation.formulation,
    materialSnapshot: simulation.materialSnapshot ?? [],
    computed: simulation.computed,
    vector: simulation.computed.vector,
    predictedStrength: simulation.recommendedStrength,
    measuredStrength: simulation.measuredStrength,
    modelUsed,
    predictions: simulation.predictions,
    confidence: simulation.confidence,
    warnings: simulation.warnings ?? [...simulation.computed.warnings, ...simulation.computed.domainWarnings],
    comment: simulation.comment,
    status: simulation.status ?? "unvalidated",
  };
}

export function buildFormulationRecords(
  database: LocalDatabaseState,
  materials: MaterialDefinition[],
  model: AnalyticsModel,
  adaptivePoints: AdaptivePoint[],
) {
  return [
    ...baseRecords(materials, model, adaptivePoints),
    ...database.experiments
      .filter((experiment) => experiment.active)
      .map((experiment) => experimentRecord(experiment, model, adaptivePoints)),
    ...database.simulations.map(simulationRecord),
  ];
}

export function buildPredictionChartPoints(records: FormulationRecord[]): ChartPoint[] {
  return records
    .filter((record) => Number.isFinite(record.measuredStrength) && Number.isFinite(record.predictedStrength))
    .map((record) => {
      const errors = makePredictionError(record.predictedStrength, record.measuredStrength);
      return {
        id: `${record.id}-prediction`,
        source: record.source,
        sourceLabel: sourceLabels[record.source],
        label: record.label,
        x: record.measuredStrength as number,
        y: record.predictedStrength as number,
        xMetric: "Résistance mesurée (MPa)",
        yMetric: "Résistance prédite (MPa)",
        fullData: record,
        ageLabel: record.ageLabel ?? "non renseigné",
        vector: record.vector,
        ...errors,
      };
    });
}

export function buildResidualChartPoints(points: ChartPoint[]): ChartPoint[] {
  return points
    .filter((point) => Number.isFinite(point.residual))
    .map((point) => ({
      ...point,
      id: `${point.fullData.id}-residual`,
      y: point.residual as number,
      yMetric: "Erreur prédiction - mesure (MPa)",
    }));
}

export function buildVariableChartPoints(
  records: FormulationRecord[],
  vectorIndex: number,
  xMetric: string,
): ChartPoint[] {
  return records
    .map((record): ChartPoint | null => {
      const y = Number.isFinite(record.measuredStrength) ? record.measuredStrength : record.predictedStrength;
      const x = record.vector[vectorIndex];
      if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
      return {
        id: `${record.id}-${vectorIndex}`,
        source: record.source,
        sourceLabel: sourceLabels[record.source],
        label: record.label,
        x,
        y: y as number,
        xMetric,
        yMetric: Number.isFinite(record.measuredStrength) ? "Résistance mesurée (MPa)" : "Résistance prédite (MPa)",
        fullData: record,
        ageLabel: record.ageLabel,
        vector: record.vector,
        ...makePredictionError(record.predictedStrength, record.measuredStrength),
      };
    })
    .filter((point): point is ChartPoint => point !== null);
}

export function buildSimulationChartPoints(records: FormulationRecord[]): ChartPoint[] {
  return records
    .filter((record) => record.source === "simulation" && Number.isFinite(record.predictedStrength))
    .map((record, index) => ({
      id: `${record.id}-simulation`,
      source: record.source,
      sourceLabel: sourceLabels[record.source],
      label: record.label,
      x: index + 1,
      y: record.predictedStrength as number,
      xMetric: "Ordre d'ajout",
      yMetric: "Résistance prédite (MPa)",
      fullData: record,
      vector: record.vector,
      ...makePredictionError(record.predictedStrength, record.measuredStrength),
    }));
}

export function buildUserTimelineChartPoints(records: FormulationRecord[], errorMode = false): ChartPoint[] {
  return records
    .filter((record) => record.source !== "base" && Number.isFinite(record.measuredStrength))
    .sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""))
    .map((record, index) => {
      const errors = makePredictionError(record.predictedStrength, record.measuredStrength);
      return {
        id: `${record.id}-${errorMode ? "timeline-error" : "timeline-strength"}`,
        source: record.source,
        sourceLabel: sourceLabels[record.source],
        label: record.label,
        x: index + 1,
        y: errorMode ? errors.absoluteError ?? 0 : (record.measuredStrength as number),
        xMetric: "Ordre d'ajout",
        yMetric: errorMode ? "Erreur absolue (MPa)" : "Résistance mesurée (MPa)",
        fullData: record,
        ageLabel: record.ageLabel,
        vector: record.vector,
        ...errors,
      };
    });
}

export function calculateChartMetrics(points: ChartPoint[]) {
  const measured = points.filter(
    (point) => Number.isFinite(point.fullData.measuredStrength) && Number.isFinite(point.fullData.predictedStrength),
  );
  if (measured.length === 0) return { count: 0, mae: 0, rmse: 0, r2: 0 };
  const mae = measured.reduce((sum, point) => sum + (point.absoluteError ?? 0), 0) / measured.length;
  const rmse = Math.sqrt(measured.reduce((sum, point) => sum + (point.residual ?? 0) ** 2, 0) / measured.length);
  const meanActual = measured.reduce((sum, point) => sum + point.x, 0) / measured.length;
  const ssRes = measured.reduce((sum, point) => sum + (point.x - point.y) ** 2, 0);
  const ssTot = measured.reduce((sum, point) => sum + (point.x - meanActual) ** 2, 0);
  return { count: measured.length, mae, rmse, r2: ssTot === 0 ? 0 : 1 - ssRes / ssTot };
}

export function filterChartPoints(points: ChartPoint[], ageFilter: string, hideOutliers: boolean) {
  return points.filter((point) => {
    if (ageFilter !== "all" && point.ageLabel !== ageFilter) return false;
    if (hideOutliers && ((point.absoluteError ?? 0) > 25 || (point.relativeErrorPct ?? 0) > 25)) return false;
    return true;
  });
}
