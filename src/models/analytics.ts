import { baseAppData } from "../data/baseDataset";
import type { LegacyDatasetRow, LocalDatabaseState, ModelKey, UserExperiment } from "../data/types";
import { predictAll, predictKNNReference, predictRF, predictXGB, type AdaptivePoint } from "./predictionEngine";
import type { FormulationComputed } from "../data/types";

export type AnalyticsModel = ModelKey | "ensemble";
export type AnalyticsSource = "base initiale" | "experience utilisateur" | "simulation" | "import";

export interface PredictionAnalysisPoint {
  id: string;
  source: AnalyticsSource;
  ageLabel: string;
  actual: number;
  predicted: number;
  residual: number;
  absoluteError: number;
  relativeErrorPct: number;
  vector: number[];
  createdAt?: string;
  label: string;
}

export interface MetricsSummary {
  count: number;
  mae: number;
  rmse: number;
  r2: number;
}

export interface DatasetOverview {
  total: number;
  baseCount: number;
  userCount: number;
  measuredCount: number;
  simulationsWithoutReal: number;
  ranges: Record<string, { min: number; max: number; unit: string }>;
}

export const variableDefinitions = [
  { key: "cement", label: "Ciment", unit: "kg/m³", vectorIndex: 0, helpId: "cement" },
  { key: "binder", label: "Liant", unit: "kg/m³", vectorIndex: 3, helpId: "wl" },
  { key: "wc", label: "W/C", unit: "-", vectorIndex: 4, helpId: "wc" },
  { key: "wl", label: "W/L", unit: "-", vectorIndex: 5, helpId: "wl" },
  { key: "gl", label: "G/L", unit: "-", vectorIndex: 6, helpId: "gl" },
  { key: "steelFibers", label: "Fibres métalliques", unit: "kg/m³", vectorIndex: 1, helpId: "cement" },
  { key: "organicFibers", label: "Fibres organiques", unit: "kg/m³", vectorIndex: 2, helpId: "cement" },
];

function vectorFromRow(row: LegacyDatasetRow) {
  return baseAppData.featureCols.map((feature) => Number(row[feature as keyof LegacyDatasetRow]));
}

function predictVector(model: AnalyticsModel, vector: number[], adaptivePoints: AdaptivePoint[]) {
  if (model === "knn") return predictKNNReference(vector);
  if (model === "xgb") return predictXGB(vector);
  if (model === "rf") return predictRF(vector);
  const computed = {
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
  } satisfies FormulationComputed;
  const bundle = predictAll(computed, adaptivePoints);
  return model === "adaptive" ? bundle.adaptiveValue : bundle.recommendedValue;
}

function makePoint(params: {
  id: string;
  source: AnalyticsSource;
  actual: number;
  predicted: number;
  vector: number[];
  ageLabel?: string;
  createdAt?: string;
  label: string;
}): PredictionAnalysisPoint {
  const residual = params.predicted - params.actual;
  const absoluteError = Math.abs(residual);
  const relativeErrorPct = (absoluteError / Math.max(1, Math.abs(params.actual))) * 100;
  return {
    ...params,
    residual,
    absoluteError,
    relativeErrorPct,
    ageLabel: params.ageLabel ?? "non renseigne",
  };
}

export function buildPredictionPoints(
  database: LocalDatabaseState,
  model: AnalyticsModel,
  adaptivePoints: AdaptivePoint[],
): PredictionAnalysisPoint[] {
  const basePoints = baseAppData.datasetRows.map((row) => {
    const vector = vectorFromRow(row);
    const actual = Number(row["fc (MPa)"]);
    const predicted = predictVector(model, vector, adaptivePoints);
    return makePoint({
      id: `base-${row.index}`,
      source: "base initiale",
      actual,
      predicted,
      vector,
      label: `Base #${row.index}`,
    });
  });

  const userPoints = database.experiments
    .filter((experiment) => experiment.active && Number.isFinite(experiment.measuredStrength))
    .map((experiment) => {
      const vector = experiment.computed.vector;
      const predicted =
        model === "ensemble"
          ? experiment.predictedStrength || predictVector(model, vector, adaptivePoints)
          : predictVector(model, vector, adaptivePoints);
      return makePoint({
        id: experiment.id,
        source: experiment.source === "import Excel/CSV" ? "import" : "experience utilisateur",
        actual: experiment.measuredStrength,
        predicted,
        vector,
        ageLabel: experiment.identification?.ageLabel ?? "non renseigne",
        createdAt: experiment.createdAt,
        label: experiment.identification?.name || experiment.id,
      });
    });

  return [...basePoints, ...userPoints];
}

export function filterPredictionPoints(
  points: PredictionAnalysisPoint[],
  ageFilter: string,
  hideOutliers: boolean,
) {
  return points.filter((point) => {
    if (ageFilter !== "all" && point.ageLabel !== ageFilter) return false;
    if (hideOutliers && (point.absoluteError > 25 || point.relativeErrorPct > 25)) return false;
    return true;
  });
}

export function calculateMetrics(points: PredictionAnalysisPoint[]): MetricsSummary {
  if (points.length === 0) return { count: 0, mae: 0, rmse: 0, r2: 0 };
  const mae = points.reduce((sum, point) => sum + point.absoluteError, 0) / points.length;
  const rmse = Math.sqrt(points.reduce((sum, point) => sum + point.residual ** 2, 0) / points.length);
  const meanActual = points.reduce((sum, point) => sum + point.actual, 0) / points.length;
  const ssRes = points.reduce((sum, point) => sum + (point.actual - point.predicted) ** 2, 0);
  const ssTot = points.reduce((sum, point) => sum + (point.actual - meanActual) ** 2, 0);
  const r2 = ssTot === 0 ? 0 : 1 - ssRes / ssTot;
  return { count: points.length, mae, rmse, r2 };
}

export function buildOverview(database: LocalDatabaseState): DatasetOverview {
  const activeExperiments = database.experiments.filter((experiment) => experiment.active);
  const allVectors = [
    ...baseAppData.datasetRows.map(vectorFromRow),
    ...activeExperiments.map((experiment) => experiment.computed.vector),
  ];
  const strengths = [
    ...baseAppData.datasetRows.map((row) => row["fc (MPa)"]),
    ...activeExperiments.map((experiment) => experiment.measuredStrength),
  ];
  const ranges: DatasetOverview["ranges"] = {
    "Resistance fc": { min: Math.min(...strengths), max: Math.max(...strengths), unit: "MPa" },
    Ciment: rangeFromVectors(allVectors, 0, "kg/m³"),
    "W/C": rangeFromVectors(allVectors, 4, "-"),
    "W/L": rangeFromVectors(allVectors, 5, "-"),
    "G/L": rangeFromVectors(allVectors, 6, "-"),
  };
  return {
    total: baseAppData.datasetRows.length + database.experiments.length,
    baseCount: baseAppData.datasetRows.length,
    userCount: database.experiments.length,
    measuredCount: baseAppData.datasetRows.length + activeExperiments.length,
    simulationsWithoutReal: database.simulations.filter((simulation) => !simulation.measuredStrength).length,
    ranges,
  };
}

function rangeFromVectors(vectors: number[][], index: number, unit: string) {
  const values = vectors.map((vector) => vector[index]).filter(Number.isFinite);
  return { min: Math.min(...values), max: Math.max(...values), unit };
}

export function userTimeline(database: LocalDatabaseState) {
  return database.experiments
    .filter((experiment) => experiment.active)
    .slice()
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((experiment, index) => ({
      x: index + 1,
      y: experiment.measuredStrength,
      error: Math.abs(experiment.measuredStrength - experiment.predictedStrength),
      source: experiment.source,
      label: experiment.identification?.name || new Date(experiment.createdAt).toLocaleDateString("fr-FR"),
    }));
}

