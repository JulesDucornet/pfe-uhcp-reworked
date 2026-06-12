import { baseAppData } from "../data/baseDataset";
import type { LegacyDatasetRow, UserExperiment } from "../data/types";
import type { AdaptivePoint } from "./predictionEngine";

const ranges = baseAppData.featureCols.map((feature) => {
  const values = baseAppData.datasetRows.map((row) => Number(row[feature as keyof LegacyDatasetRow]));
  return { min: Math.min(...values), max: Math.max(...values) };
});

export function baseAdaptivePoints(): AdaptivePoint[] {
  return baseAppData.datasetRows.map((row) => ({
    vector: baseAppData.featureCols.map((feature) => Number(row[feature as keyof LegacyDatasetRow])),
    strength: Number(row[baseAppData.targetCol as keyof LegacyDatasetRow]),
    source: "base",
    active: true,
  }));
}

export function userAdaptivePoints(experiments: UserExperiment[]): AdaptivePoint[] {
  return experiments.map((experiment) => ({
    vector: experiment.computed.vector,
    strength: experiment.measuredStrength,
    source: "user",
    active: experiment.active,
  }));
}

export function mergedAdaptivePoints(experiments: UserExperiment[]): AdaptivePoint[] {
  return [...baseAdaptivePoints(), ...userAdaptivePoints(experiments).filter((point) => point.active)];
}

function scaledDistance(a: number[], b: number[]) {
  return Math.sqrt(
    a.reduce((sum, value, index) => {
      const range = Math.max(1e-9, ranges[index].max - ranges[index].min);
      return sum + ((value - b[index]) / range) ** 2;
    }, 0),
  );
}

export function predictAdaptive(vector: number[], points: AdaptivePoint[], k = 9) {
  const activePoints = points.filter((point) => point.active);
  if (activePoints.length === 0) {
    return { value: 0, confidence: 0, details: "Aucune donnée active." };
  }

  const nearest = activePoints
    .map((point) => ({ ...point, distance: scaledDistance(vector, point.vector) }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, Math.min(k, activePoints.length));

  const weighted = nearest.map((point) => {
    const sourceBoost = point.source === "user" ? 1.45 : 1;
    return { ...point, weight: sourceBoost / (0.025 + point.distance) ** 2 };
  });
  const totalWeight = weighted.reduce((sum, point) => sum + point.weight, 0);
  const value = weighted.reduce((sum, point) => sum + point.strength * point.weight, 0) / totalWeight;
  const meanDistance = nearest.reduce((sum, point) => sum + point.distance, 0) / nearest.length;
  const userNeighbors = nearest.filter((point) => point.source === "user").length;
  const confidence = Math.max(18, Math.min(96, 92 - meanDistance * 140 + userNeighbors * 5));
  const details = `${nearest.length} voisins pondérés, ${userNeighbors} point(s) utilisateur proche(s).`;
  return { value, confidence, details, nearest };
}
