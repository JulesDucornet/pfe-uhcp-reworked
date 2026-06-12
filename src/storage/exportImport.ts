import { baseAppData } from "../data/baseDataset";
import {
  buildMaterialCatalog,
  createSelectedMaterials,
  emptyMasses,
  formulationSlots,
} from "../data/materials";
import type {
  FreshConcreteMeasurements,
  FormulationDraft,
  FormulationSlot,
  LocalDatabaseState,
  MaterialCategory,
  MaterialDefinition,
  TestAgePreset,
  UserExperiment,
} from "../data/types";
import { mergedAdaptivePoints } from "../models/adaptiveDataset";
import { computeMechanicalErrors, validateExperimentInput } from "../models/experimentValidation";
import { computeFormulation, materialSnapshot } from "../models/formulation";
import { predictAll } from "../models/predictionEngine";

export interface ExportEnvelope {
  app: "pfe-uhcp-reworked";
  exportedAt: string;
  schemaVersion: 1;
  database: LocalDatabaseState;
}

export interface ImportResult {
  database: LocalDatabaseState;
  message: string;
}

type TabularRow = Record<string, unknown>;

const slotAliases: Record<FormulationSlot, string[]> = {
  ciment: ["ciment", "cement", "ciment_kg_m3", "cement_kg_m3"],
  filler: ["filler", "fillers", "filler_kg_m3"],
  cendre: ["cendre", "cendre_volante", "fly_ash", "cendres_volantes"],
  sable: ["sable", "sand", "sable_kg_m3"],
  gravillons: ["gravillons", "gravier", "gravel", "coarse_aggregate"],
  eau: ["eau", "water", "eau_kg_m3"],
  super: ["super", "superplastifiant", "superplasticizer", "adjuvant"],
  fibres: ["fibres", "fibres_metalliques", "steel_fibers", "metallic_fibers"],
  fibres_org: ["fibres_org", "fibres_organiques", "organic_fibers"],
  addition: ["addition", "additions", "adjuvant_addition"],
  autre: ["autre", "other", "autres_materiaux"],
};

const categoryToSlot: Partial<Record<MaterialCategory, FormulationSlot>> = {
  Ciments: "ciment",
  Fillers: "filler",
  "Cendres volantes": "cendre",
  Sables: "sable",
  Gravillons: "gravillons",
  Eau: "eau",
  Superplastifiants: "super",
  "Fibres métalliques": "fibres",
  "Fibres organiques": "fibres_org",
  "Additions / adjuvants": "addition",
  "Autres matériaux": "autre",
};

const slotToCategory: Record<FormulationSlot, MaterialCategory> = {
  ciment: "Ciments",
  filler: "Fillers",
  cendre: "Cendres volantes",
  sable: "Sables",
  gravillons: "Gravillons",
  eau: "Eau",
  super: "Superplastifiants",
  fibres: "Fibres métalliques",
  fibres_org: "Fibres organiques",
  addition: "Additions / adjuvants",
  autre: "Autres matériaux",
};

const ageImportOptions: readonly TestAgePreset[] = ["1j", "3j", "7j", "28j", "56j", "90j", "personnalise"];

export function createJsonExport(database: LocalDatabaseState): string {
  const envelope: ExportEnvelope = {
    app: "pfe-uhcp-reworked",
    exportedAt: new Date().toISOString(),
    schemaVersion: 1,
    database,
  };
  return JSON.stringify(envelope, null, 2);
}

export function parseJsonImport(raw: string): LocalDatabaseState {
  const parsed = JSON.parse(raw) as unknown;
  const candidate =
    parsed && typeof parsed === "object" && "database" in parsed
      ? (parsed as Partial<ExportEnvelope>).database
      : parsed;
  const database = candidate as Partial<LocalDatabaseState> | undefined;
  if (!database || database.version !== 1) {
    throw new Error("Fichier JSON incompatible ou schema inconnu.");
  }
  return {
    version: 1,
    materials: Array.isArray(database.materials) ? database.materials : [],
    disabledBuiltinMaterialIds: Array.isArray(database.disabledBuiltinMaterialIds)
      ? database.disabledBuiltinMaterialIds
      : [],
    experiments: Array.isArray(database.experiments) ? database.experiments : [],
    simulations: Array.isArray(database.simulations) ? database.simulations : [],
  };
}

export async function importUserDataFile(file: File, current: LocalDatabaseState): Promise<ImportResult> {
  const extension = file.name.split(".").pop()?.toLowerCase();
  if (extension === "json") {
    return {
      database: parseJsonImport(await file.text()),
      message: "Import JSON realise. La base locale a ete remplacee par le fichier selectionne.",
    };
  }
  if (extension === "xlsx" || extension === "xls") {
    const { default: readExcelFile } = await import("read-excel-file/browser");
    const workbook = await readExcelFile(file);
    const sheets: Record<string, TabularRow[]> = {};
    workbook.forEach(({ sheet, data }) => {
      sheets[sheet] = rowsToObjects(data);
    });
    return mergeTabularImport(sheets, current);
  }
  if (extension === "csv") {
    const rows = parseDelimitedTable(await file.text());
    return mergeTabularImport({ User_Experiments: rows }, current);
  }
  throw new Error("Format non pris en charge. Utiliser JSON, CSV, XLS ou XLSX.");
}

function mergeTabularImport(sheets: Record<string, TabularRow[]>, current: LocalDatabaseState): ImportResult {
  const materialRows = findSheet(sheets, "Materials");
  const importedMaterials = materialRows.map(rowToMaterial).filter((material): material is MaterialDefinition => Boolean(material));
  const nextWithMaterials: LocalDatabaseState = {
    ...current,
    materials: mergeById(current.materials, importedMaterials),
  };
  const catalog = buildMaterialCatalog(nextWithMaterials.materials, nextWithMaterials.disabledBuiltinMaterialIds);
  const experimentRows = findSheet(sheets, "User_Experiments");
  const importedExperiments = experimentRows
    .map((row) => rowToExperiment(row, nextWithMaterials, catalog))
    .filter((experiment): experiment is UserExperiment => Boolean(experiment));

  return {
    database: {
      ...nextWithMaterials,
      experiments: [...importedExperiments, ...current.experiments],
    },
    message: `${importedMaterials.length} matériau(x) et ${importedExperiments.length} essai(s) importes depuis le fichier tabulaire.`,
  };
}

function findSheet(sheets: Record<string, TabularRow[]>, wanted: string) {
  const normalizedWanted = normalizeKey(wanted);
  const match =
    Object.entries(sheets).find(([name]) => normalizeKey(name) === normalizedWanted)?.[1] ??
    Object.entries(sheets).find(([name]) => normalizeKey(name).includes(normalizedWanted))?.[1];
  return match ?? [];
}

function rowToMaterial(row: TabularRow): MaterialDefinition | null {
  const name = readText(row, ["name", "nom", "material", "materiau"]);
  if (!name) return null;
  const slot = readSlot(row);
  const density = readNumber(row, ["density", "densite", "densite_kg_m3"]);
  if (!slot || !density) return null;
  const now = new Date().toISOString();
  return {
    id: readText(row, ["id", "material_id"]) || makeImportId("mat", name),
    name,
    category: readCategory(row) ?? slotToCategory[slot],
    slot,
    density,
    role: readText(row, ["role", "fonction"]) || "Materiau importe",
    modulus: readNumber(row, ["module", "modulus", "rigidite"]),
    granulometry: readText(row, ["granulometrie", "granulometry"]),
    classType: readText(row, ["classe", "type", "class_type"]),
    dosageMin: readNumber(row, ["dosage_min", "min"]),
    dosageMax: readNumber(row, ["dosage_max", "max"]),
    unit: readText(row, ["unite", "unit"]) || "kg/m³",
    notes: readText(row, ["notes", "commentaire", "comment"]),
    source: readText(row, ["source"]) || "Import Excel/CSV",
    addedAt: readText(row, ["added_at", "ajoute_le", "date_ajout"]) || now,
    active: readBool(row, ["active", "actif"], true),
    builtin: false,
    countsAsBinder: readBool(row, ["counts_as_binder", "liant", "compte_liant"], ["ciment", "filler", "cendre", "addition"].includes(slot)),
  };
}

function rowToExperiment(
  row: TabularRow,
  current: LocalDatabaseState,
  catalog: MaterialDefinition[],
): UserExperiment | null {
  const measuredStrength = readNumber(row, ["measured_strength_mpa", "resistance_mpa", "resistance_mesuree", "fc_mpa"]);
  if (!Number.isFinite(measuredStrength ?? NaN) || (measuredStrength ?? 0) <= 0) return null;
  const measured = measuredStrength as number;

  const draft: FormulationDraft = {
    masses: emptyMasses(),
    selectedMaterials: createSelectedMaterials(catalog),
  };

  formulationSlots.forEach(({ slot }) => {
    draft.masses[slot] = readNumber(row, slotAliases[slot]) ?? 0;
    const materialHint = readText(row, [`${slot}_material_id`, `${slot}_material`, `${slot}_materiau`]);
    if (materialHint) {
      const normalizedHint = normalizeKey(materialHint);
      const match = catalog.find(
        (material) =>
          material.slot === slot &&
          (normalizeKey(material.id) === normalizedHint || normalizeKey(material.name) === normalizedHint),
      );
      if (match) draft.selectedMaterials[slot] = match.id;
    }
  });

  const computed = computeFormulation(draft, catalog);
  const predictedStrength =
    readNumber(row, ["predicted_strength_mpa", "resistance_predite", "prediction_mpa"]) ??
    predictAll(computed, mergedAdaptivePoints(current.experiments)).recommendedValue;
  const freshConcrete = rowToFreshConcrete(row);
  const identification = {
    name: readText(row, ["name", "nom_essai", "trial_name"]),
    formulationDate: readText(row, ["formulation_date", "date_formulation"]),
    castingDate: readText(row, ["casting_date", "date_betonnage"]),
    compressionTestDate: readText(row, ["compression_test_date", "test_date", "date_essai"]),
    ageLabel: readEnum(row, ["age_label", "age"], ageImportOptions),
    concreteAgeDays: readNumber(row, ["age_days", "age_jours"]),
    operator: readText(row, ["operator", "operateur"]),
    group: readText(row, ["group", "groupe"]),
  };
  const errors = computeMechanicalErrors(measured, predictedStrength);

  return {
    id: readText(row, ["id", "experiment_id"]) || makeImportId("exp", identification.name || "import"),
    createdAt: readText(row, ["created_at", "date_ajout"]) || new Date().toISOString(),
    identification,
    freshConcrete,
    mechanical: {
      measuredCompressiveStrength: measured,
      predictedBeforeTest: predictedStrength,
      predictionModel: readText(row, ["prediction_model", "modele_prediction"]) || "import",
      ...errors,
    },
    testDate: identification.compressionTestDate,
    comment: readText(row, ["comment", "commentaire", "notes"]),
    source: "import Excel/CSV",
    active: readBool(row, ["active", "actif"], true),
    formulation: draft,
    materialSnapshot: materialSnapshot(draft, catalog),
    computed,
    predictedStrength,
    measuredStrength: measured,
    validationWarnings: validateExperimentInput({
      draft,
      computed,
      measuredStrength: measured,
      predictedStrength,
      freshConcrete,
    }),
  };
}

function rowToFreshConcrete(row: TabularRow): FreshConcreteMeasurements {
  return {
    slumpMm: readNumber(row, ["slump_mm", "slump"]),
    slumpFlowMm: readNumber(row, ["slump_flow_mm", "etalement_mm"]),
    t500Seconds: readNumber(row, ["t500_s", "t500_seconds"]),
    freshDensityKgM3: readNumber(row, ["fresh_density_kg_m3", "masse_volumique_fraiche"]),
    concreteTemperatureC: readNumber(row, ["concrete_temperature_c", "temperature_beton"]),
    ambientTemperatureC: readNumber(row, ["ambient_temperature_c", "temperature_ambiante"]),
    ambientHumidityPct: readNumber(row, ["ambient_humidity_pct", "humidite"]),
    airContentPct: readNumber(row, ["air_content_pct", "teneur_air"]),
    segregation: readEnum(row, ["segregation"], ["oui", "non", "indetermine"]),
    bleeding: readEnum(row, ["bleeding", "ressuage"], ["oui", "non", "indetermine"]),
    workability: readEnum(row, ["workability", "ouvrabilite"], ["tres ferme", "ferme", "plastique", "fluide", "tres fluide", "autoplacant"]),
    mixingTimeSeconds: readNumber(row, ["mixing_time_s", "temps_malaxage_s"]),
    timeToMoldingMinutes: readNumber(row, ["time_to_molding_min", "temps_mise_moule_min"]),
    specimenType: readEnum(row, ["specimen_type", "type_eprouvette"], ["cylindre", "cube", "prisme", "autre"]),
    specimenDimensions: readText(row, ["specimen_dimensions", "dimensions_eprouvette"]),
    compactionMode: readEnum(row, ["compaction_mode", "compactage"], ["aucune", "table vibrante", "aiguille vibrante", "damage manuel", "autre"]),
    curingConditions: readEnum(row, ["curing_conditions", "conditions_cure"], ["eau", "chambre humide", "air ambiant", "autre"]),
    curingTemperatureC: readNumber(row, ["curing_temperature_c", "temperature_cure"]),
    anomalyComment: readText(row, ["anomaly_comment", "anomalies"]),
  };
}

function mergeById<T extends { id: string }>(existing: T[], imported: T[]) {
  const byId = new Map(existing.map((item) => [item.id, item]));
  imported.forEach((item) => byId.set(item.id, item));
  return Array.from(byId.values());
}

function parseDelimitedTable(text: string): TabularRow[] {
  const firstLine = text.split(/\r?\n/)[0] ?? "";
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) >= (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows = parseCsvRows(text, delimiter);
  const headers = rows.shift()?.map((header) => header.trim()) ?? [];
  return rows
    .filter((row) => row.some((cell) => cell.trim() !== ""))
    .map((row) => Object.fromEntries(headers.map((header, index) => [header, row[index] ?? ""])));
}

function rowsToObjects(rows: unknown[][]): TabularRow[] {
  const [headersRaw, ...body] = rows;
  const headers = (headersRaw ?? []).map((header) => String(header ?? "").trim());
  return body
    .filter((row) => row.some((cell) => cell != null && String(cell).trim() !== ""))
    .map((row) =>
      Object.fromEntries(
        headers.map((header, index) => {
          const value = row[index];
          return [header, value instanceof Date ? value.toISOString().slice(0, 10) : value];
        }),
      ),
    );
}

function parseCsvRows(text: string, delimiter: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];
    if (char === '"' && inQuotes && next === '"') {
      cell += '"';
      i += 1;
    } else if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === delimiter && !inQuotes) {
      row.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  row.push(cell);
  rows.push(row);
  return rows;
}

function csvEscape(value: unknown) {
  const text = value == null ? "" : String(value);
  return /[",\n;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(rows: Array<Record<string, unknown>>) {
  if (rows.length === 0) return "";
  const headers = Array.from(new Set(rows.flatMap((row) => Object.keys(row))));
  return [
    headers.map(csvEscape).join(";"),
    ...rows.map((row) => headers.map((header) => csvEscape(row[header])).join(";")),
  ].join("\n");
}

export function exportMaterialsCsv(database: LocalDatabaseState) {
  const materials = buildMaterialCatalog(database.materials, database.disabledBuiltinMaterialIds);
  return toCsv(
    materials.map((material: MaterialDefinition) => ({
      id: material.id,
      nom: material.name,
      categorie: material.category,
      slot: material.slot,
      densite: material.density,
      role: material.role,
      module: material.modulus ?? "",
      granulometrie: material.granulometry ?? "",
      classe: material.classType ?? "",
      dosage_min: material.dosageMin ?? "",
      dosage_max: material.dosageMax ?? "",
      unite: material.unit,
      actif: material.active ? "oui" : "non",
      source: material.source ?? "",
      notes: material.notes ?? "",
      ajoute_le: material.addedAt,
      compte_liant: material.countsAsBinder ? "oui" : "non",
      builtin: material.builtin ? "oui" : "non",
    })),
  );
}

export function exportFormulationsCsv(experiments: UserExperiment[]) {
  const baseRows = baseAppData.datasetRows.map((row) => ({
    source: "base initiale",
    id: row.index,
    ciment: row[baseAppData.featureCols[0] as keyof typeof row],
    fibres_metalliques: row[baseAppData.featureCols[1] as keyof typeof row],
    fibres_organiques: row[baseAppData.featureCols[2] as keyof typeof row],
    liant: row.Liant,
    wc: row["W/C"],
    wl: row["W/L"],
    gl: row["G/L"],
    resistance_mpa: row["fc (MPa)"],
    actif: "oui",
    commentaire: "",
  }));
  const userRows = experiments.map((experiment) => ({
    source: experiment.source,
    id: experiment.id,
    nom_essai: experiment.identification?.name ?? "",
    date_formulation: experiment.identification?.formulationDate ?? "",
    date_betonnage: experiment.identification?.castingDate ?? "",
    date_test: experiment.identification?.compressionTestDate ?? experiment.testDate ?? "",
    age: experiment.identification?.ageLabel ?? "",
    age_jours: experiment.identification?.concreteAgeDays ?? "",
    operateur: experiment.identification?.operator ?? "",
    groupe: experiment.identification?.group ?? "",
    ciment: experiment.formulation.masses.ciment,
    filler: experiment.formulation.masses.filler,
    cendre: experiment.formulation.masses.cendre,
    sable: experiment.formulation.masses.sable,
    gravillons: experiment.formulation.masses.gravillons,
    eau: experiment.formulation.masses.eau,
    superplastifiant: experiment.formulation.masses.super,
    fibres_metalliques: experiment.formulation.masses.fibres,
    fibres_organiques: experiment.formulation.masses.fibres_org,
    addition: experiment.formulation.masses.addition,
    autre: experiment.formulation.masses.autre,
    liant: experiment.computed.liant,
    volume: experiment.computed.totalVolume,
    masse_totale: experiment.computed.totalMass,
    wc: experiment.computed.wc,
    wl: experiment.computed.wl,
    gl: experiment.computed.gl,
    resistance_predite: experiment.predictedStrength,
    resistance_mpa: experiment.measuredStrength,
    erreur_absolue: experiment.mechanical?.absoluteError ?? "",
    erreur_relative_pct: experiment.mechanical?.relativeErrorPct ?? "",
    slump_mm: experiment.freshConcrete?.slumpMm ?? "",
    slump_flow_mm: experiment.freshConcrete?.slumpFlowMm ?? "",
    t500_s: experiment.freshConcrete?.t500Seconds ?? "",
    masse_volumique_fraiche: experiment.freshConcrete?.freshDensityKgM3 ?? "",
    temperature_beton: experiment.freshConcrete?.concreteTemperatureC ?? "",
    temperature_ambiante: experiment.freshConcrete?.ambientTemperatureC ?? "",
    humidite: experiment.freshConcrete?.ambientHumidityPct ?? "",
    teneur_air: experiment.freshConcrete?.airContentPct ?? "",
    segregation: experiment.freshConcrete?.segregation ?? "",
    ressuage: experiment.freshConcrete?.bleeding ?? "",
    ouvrabilite: experiment.freshConcrete?.workability ?? "",
    compactage: experiment.freshConcrete?.compactionMode ?? "",
    conditions_cure: experiment.freshConcrete?.curingConditions ?? "",
    temperature_cure: experiment.freshConcrete?.curingTemperatureC ?? "",
    actif: experiment.active ? "oui" : "non",
    avertissements: experiment.validationWarnings?.join(" | ") ?? "",
    commentaire: experiment.comment ?? "",
  }));
  return toCsv([...baseRows, ...userRows]);
}

export function downloadText(filename: string, content: string, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function readText(row: TabularRow, aliases: string[]) {
  const value = readValue(row, aliases);
  return value == null || String(value).trim() === "" ? undefined : String(value).trim();
}

function readNumber(row: TabularRow, aliases: string[]) {
  const value = readValue(row, aliases);
  if (value == null || String(value).trim() === "") return undefined;
  const number = Number(String(value).replace(",", "."));
  return Number.isFinite(number) ? number : undefined;
}

function readBool(row: TabularRow, aliases: string[], fallback: boolean) {
  const value = readText(row, aliases);
  if (!value) return fallback;
  return ["1", "true", "oui", "yes", "actif", "active"].includes(normalizeKey(value));
}

function readEnum<T extends string>(row: TabularRow, aliases: string[], allowed: readonly T[]): T | undefined {
  const value = readText(row, aliases);
  if (!value) return undefined;
  const normalized = normalizeKey(value);
  return allowed.find((item) => normalizeKey(item) === normalized);
}

function readValue(row: TabularRow, aliases: string[]) {
  const normalized = Object.fromEntries(Object.entries(row).map(([key, value]) => [normalizeKey(key), value]));
  return aliases.map(normalizeKey).map((alias) => normalized[alias]).find((value) => value != null && String(value).trim() !== "");
}

function readSlot(row: TabularRow): FormulationSlot | undefined {
  const slot = readText(row, ["slot", "famille_modele"]);
  if (slot && formulationSlots.some((item) => item.slot === slot)) return slot as FormulationSlot;
  const category = readCategory(row);
  return category ? categoryToSlot[category] : undefined;
}

function readCategory(row: TabularRow): MaterialCategory | undefined {
  const category = readText(row, ["category", "categorie"]);
  if (!category) return undefined;
  const normalized = normalizeKey(category);
  return Object.keys(categoryToSlot).find((candidate) => normalizeKey(candidate) === normalized) as MaterialCategory | undefined;
}


function makeImportId(prefix: string, value: string) {
  return `${prefix}-import-${normalizeKey(value).slice(0, 38)}-${Date.now().toString(36)}`;
}

function normalizeKey(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}
