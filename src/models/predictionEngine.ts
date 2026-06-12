import { baseAppData } from "../data/baseDataset";
import type { FormulationComputed, ModelKey, PredictionBundle, PredictionResult, XgbTreeNode } from "../data/types";
import { predictAdaptive } from "./adaptiveDataset";

export interface AdaptivePoint {
  vector: number[];
  strength: number;
  source: "base" | "user";
  active: boolean;
}

export function predictKNNReference(vector: number[]) {
  const { X, y, n_neighbors: k } = baseAppData.models.knn;
  const distances = X.map((row, index) => {
    const distance = Math.sqrt(row.reduce((sum, value, j) => sum + (value - vector[j]) ** 2, 0));
    return { distance, strength: y[index] };
  })
    .sort((a, b) => a.distance - b.distance)
    .slice(0, k);
  return distances.reduce((sum, item) => sum + item.strength, 0) / k;
}

function predictTreeJson(tree: XgbTreeNode, valuesByFeature: Record<string, number>) {
  let node: XgbTreeNode | undefined = tree;
  while (node && node.leaf === undefined) {
    const split = node.split ?? "";
    const value: number = valuesByFeature[split] ?? 0;
    const goTo: number | undefined = value < (node.split_condition ?? 0) ? node.yes : node.no;
    node = node.children?.find((child) => child.nodeid === goTo);
  }
  return node?.leaf ?? 0;
}

export function predictXGB(vector: number[]) {
  const valuesByFeature = Object.fromEntries(baseAppData.featureCols.map((feature, index) => [feature, vector[index]]));
  return (
    baseAppData.models.xgb.baseScore +
    baseAppData.models.xgb.trees.reduce((sum, tree) => sum + predictTreeJson(tree, valuesByFeature), 0)
  );
}

export function predictRF(vector: number[]) {
  return (
    baseAppData.models.rf.trees.reduce((sum, tree) => {
      let index = 0;
      while (tree.children_left[index] !== -1) {
        const featureIndex = tree.feature[index];
        index =
          vector[featureIndex] <= tree.threshold[index] ? tree.children_left[index] : tree.children_right[index];
      }
      return sum + tree.value[index];
    }, 0) / baseAppData.models.rf.trees.length
  );
}

export function predictReferenceModels(vector: number[]): PredictionResult[] {
  return [
    { key: "knn", label: "K-PPV référence", value: predictKNNReference(vector) },
    { key: "xgb", label: "XGBoost référence", value: predictXGB(vector) },
    { key: "rf", label: "Forêt aléatoire référence", value: predictRF(vector) },
  ];
}

export function predictAll(computed: FormulationComputed, adaptivePoints: AdaptivePoint[]): PredictionBundle {
  const reference = predictReferenceModels(computed.vector);
  const referenceAverage = reference.reduce((sum, result) => sum + result.value, 0) / reference.length;
  const adaptive = predictAdaptive(computed.vector, adaptivePoints);
  const predictions: PredictionResult[] = [
    ...reference,
    {
      key: "adaptive",
      label: "Moteur adaptatif local",
      value: adaptive.value,
      confidence: adaptive.confidence,
      details: adaptive.details,
    },
  ];
  const activeUserPoints = adaptivePoints.filter((point) => point.source === "user" && point.active).length;
  const recommendedValue = activeUserPoints > 0 ? adaptive.value * 0.62 + referenceAverage * 0.38 : referenceAverage;
  return { predictions, referenceAverage, adaptiveValue: adaptive.value, recommendedValue };
}

export const modelLabel = (key: ModelKey) =>
  key === "adaptive"
    ? "Moteur adaptatif local"
    : key === "knn"
      ? "K-PPV référence"
      : key === "xgb"
        ? "XGBoost référence"
        : "Forêt aléatoire référence";
