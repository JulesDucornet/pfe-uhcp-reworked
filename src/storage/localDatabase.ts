import type { LocalDatabaseState, MaterialDefinition, SimulationRecord, UserExperiment } from "../data/types";

const STORAGE_KEY = "pfe-uhcp-local-database-v1";

export const emptyDatabase = (): LocalDatabaseState => ({
  version: 1,
  materials: [],
  disabledBuiltinMaterialIds: [],
  experiments: [],
  simulations: [],
});

function isDatabaseLike(value: unknown): value is LocalDatabaseState {
  if (!value || typeof value !== "object") return false;
  const maybe = value as Partial<LocalDatabaseState>;
  return (
    maybe.version === 1 &&
    Array.isArray(maybe.materials) &&
    Array.isArray(maybe.disabledBuiltinMaterialIds) &&
    Array.isArray(maybe.experiments) &&
    Array.isArray(maybe.simulations)
  );
}

export function loadLocalDatabase(): LocalDatabaseState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyDatabase();
    const parsed = JSON.parse(raw);
    return isDatabaseLike(parsed) ? parsed : emptyDatabase();
  } catch {
    return emptyDatabase();
  }
}

export function saveLocalDatabase(state: LocalDatabaseState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function replaceLocalDatabase(state: LocalDatabaseState) {
  saveLocalDatabase(state);
  return state;
}

export function addOrUpdateMaterial(state: LocalDatabaseState, material: MaterialDefinition): LocalDatabaseState {
  const exists = state.materials.some((item) => item.id === material.id);
  return {
    ...state,
    materials: exists
      ? state.materials.map((item) => (item.id === material.id ? material : item))
      : [...state.materials, material],
  };
}

export function toggleBuiltinMaterial(state: LocalDatabaseState, id: string, active: boolean): LocalDatabaseState {
  return {
    ...state,
    disabledBuiltinMaterialIds: active
      ? state.disabledBuiltinMaterialIds.filter((item) => item !== id)
      : Array.from(new Set([...state.disabledBuiltinMaterialIds, id])),
  };
}

export function removeUserMaterial(state: LocalDatabaseState, id: string): LocalDatabaseState {
  return { ...state, materials: state.materials.filter((material) => material.id !== id) };
}

export function addExperiment(state: LocalDatabaseState, experiment: UserExperiment): LocalDatabaseState {
  return { ...state, experiments: [experiment, ...state.experiments] };
}

export function updateExperiment(state: LocalDatabaseState, experiment: UserExperiment): LocalDatabaseState {
  return {
    ...state,
    experiments: state.experiments.map((item) => (item.id === experiment.id ? experiment : item)),
  };
}

export function deleteExperiment(state: LocalDatabaseState, id: string): LocalDatabaseState {
  return { ...state, experiments: state.experiments.filter((experiment) => experiment.id !== id) };
}

export function addSimulation(state: LocalDatabaseState, simulation: SimulationRecord): LocalDatabaseState {
  return { ...state, simulations: [simulation, ...state.simulations].slice(0, 200) };
}

export function updateSimulation(state: LocalDatabaseState, simulation: SimulationRecord): LocalDatabaseState {
  return {
    ...state,
    simulations: state.simulations.map((item) => (item.id === simulation.id ? simulation : item)),
  };
}

export function deleteSimulation(state: LocalDatabaseState, id: string): LocalDatabaseState {
  return { ...state, simulations: state.simulations.filter((simulation) => simulation.id !== id) };
}

export function resetLocalDatabase() {
  localStorage.removeItem(STORAGE_KEY);
  return emptyDatabase();
}

export function makeId(prefix: string) {
  if ("crypto" in window && window.crypto?.randomUUID) return `${prefix}-${window.crypto.randomUUID()}`;
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

