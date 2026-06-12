import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Database,
  Download,
  FlaskConical,
  History,
  Layers3,
  PackagePlus,
  Search,
  Settings,
  Upload,
} from "lucide-react";
import { buildMaterialCatalog, createEmptyDraft } from "../data/materials";
import type { FormulationDraft, LocalDatabaseState, SimulationRecord, UserExperiment } from "../data/types";
import { mergedAdaptivePoints } from "../models/adaptiveDataset";
import {
  computeFormulation,
  draftFromDatasetRow,
  isVolumeValid,
  materialSnapshot,
  normalizeAggregatesToVolume,
  roundDraftMasses,
} from "../models/formulation";
import { predictAll } from "../models/predictionEngine";
import { baseAppData } from "../data/baseDataset";
import {
  addExperiment,
  addSimulation,
  emptyDatabase,
  loadLocalDatabase,
  makeId,
  replaceLocalDatabase,
  saveLocalDatabase,
} from "../storage/localDatabase";
import Dashboard from "./components/Dashboard";
import DirectFormulation from "./components/DirectFormulation";
import InverseFormulation from "./components/InverseFormulation";
import MaterialsManager from "./components/MaterialsManager";
import ExperimentPanel from "./components/ExperimentPanel";
import HistoryPanel from "./components/HistoryPanel";
import DataPanel from "./components/DataPanel";
import ChartsPanel from "./components/ChartsPanel";
import ExportImportPanel from "./components/ExportImportPanel";
import MethodologyPanel from "./components/MethodologyPanel";
import { computeMechanicalErrors, validateExperimentInput } from "../models/experimentValidation";
import { useI18n } from "../i18n/i18n";

type SectionKey =
  | "dashboard"
  | "direct"
  | "inverse"
  | "materials"
  | "experiment"
  | "history"
  | "data"
  | "charts"
  | "exchange"
  | "method";

const sections: Array<{ key: SectionKey; labelKey: string; icon: typeof BarChart3 }> = [
  { key: "dashboard", labelKey: "nav.dashboard", icon: BarChart3 },
  { key: "direct", labelKey: "nav.direct", icon: FlaskConical },
  { key: "inverse", labelKey: "nav.inverse", icon: Search },
  { key: "materials", labelKey: "nav.materials", icon: Layers3 },
  { key: "experiment", labelKey: "nav.experiment", icon: PackagePlus },
  { key: "history", labelKey: "nav.history", icon: History },
  { key: "data", labelKey: "nav.data", icon: Database },
  { key: "charts", labelKey: "nav.charts", icon: Settings },
  { key: "exchange", labelKey: "nav.exchange", icon: Download },
  { key: "method", labelKey: "nav.method", icon: Upload },
];

export default function App() {
  const { language, setLanguage, t } = useI18n();
  const [database, setDatabase] = useState<LocalDatabaseState>(() =>
    typeof window === "undefined" ? emptyDatabase() : loadLocalDatabase(),
  );
  const [appMessage, setAppMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const materials = useMemo(
    () => buildMaterialCatalog(database.materials, database.disabledBuiltinMaterialIds),
    [database.materials, database.disabledBuiltinMaterialIds],
  );
  const [draft, setDraft] = useState<FormulationDraft>(() => createEmptyDraft(buildMaterialCatalog([], [])));
  const [activeSection, setActiveSection] = useState<SectionKey>("dashboard");

  useEffect(() => {
    setDraft((current) => {
      const selectedMaterials = { ...current.selectedMaterials };
      for (const material of materials) {
        if (!selectedMaterials[material.slot] && material.active) selectedMaterials[material.slot] = material.id;
      }
      return { ...current, selectedMaterials };
    });
  }, [materials]);

  const computed = useMemo(() => computeFormulation(draft, materials), [draft, materials]);
  const adaptivePoints = useMemo(() => mergedAdaptivePoints(database.experiments), [database.experiments]);
  const predictions = useMemo(() => predictAll(computed, adaptivePoints), [computed, adaptivePoints]);

  const updateDatabase = (updater: (state: LocalDatabaseState) => LocalDatabaseState) => {
    setDatabase((state) => {
      try {
        const next = updater(state);
        saveLocalDatabase(next);
        return next;
      } catch (error) {
        const text = error instanceof Error ? error.message : t("app.saveFailed");
        console.error("Local database update failed", error);
        window.setTimeout(() => setAppMessage({ type: "error", text }), 0);
        return state;
      }
    });
  };

  const loadExample = () => {
    const row = baseAppData.datasetRows.find((item) => item["W/L"] > 0 && item["G/L"] > 0) ?? baseAppData.datasetRows[0];
    setDraft(roundDraftMasses(normalizeAggregatesToVolume(draftFromDatasetRow(row, draft.selectedMaterials), materials)));
    setActiveSection("direct");
  };

  const applyDraft = (next: FormulationDraft) => {
    setDraft(roundDraftMasses(next));
    setActiveSection("direct");
  };

  const saveSimulation = () => {
    if (!isVolumeValid(computed.totalVolume)) {
      setAppMessage({
        type: "error",
        text: t("app.simulationInvalidVolume"),
      });
      return;
    }
    if (!Number.isFinite(predictions.recommendedValue)) {
      setAppMessage({
        type: "error",
        text: t("app.simulationNoPrediction"),
      });
      return;
    }
    const adaptivePrediction = predictions.predictions.find((prediction) => prediction.key === "adaptive");
    const simulation: SimulationRecord = {
      id: makeId("sim"),
      createdAt: new Date().toISOString(),
      source: "simulation",
      status: "unvalidated",
      modelUsed: "recommended",
      formulation: {
        masses: { ...draft.masses },
        selectedMaterials: { ...draft.selectedMaterials },
      },
      materialSnapshot: materialSnapshot(draft, materials),
      computed: {
        ...computed,
        vector: [...computed.vector],
        warnings: [...computed.warnings],
        domainWarnings: [...computed.domainWarnings],
      },
      predictions: predictions.predictions.map((prediction) => ({ ...prediction })),
      recommendedStrength: predictions.recommendedValue,
      confidence: adaptivePrediction?.confidence,
      warnings: [...computed.warnings, ...computed.domainWarnings],
    };
    updateDatabase((state) => addSimulation(state, simulation));
    setAppMessage({ type: "success", text: t("app.saveSuccess") });
    setActiveSection("history");
  };

  const saveExperiment = (input: {
    measuredStrength: number;
    predictedStrength: number;
    source: UserExperiment["source"];
    identification?: UserExperiment["identification"];
    freshConcrete?: UserExperiment["freshConcrete"];
    predictionModel?: string;
    testDate?: string;
    comment?: string;
  }) => {
    const errors = computeMechanicalErrors(input.measuredStrength, input.predictedStrength);
    const experiment: UserExperiment = {
      id: makeId("exp"),
      createdAt: new Date().toISOString(),
      identification: input.identification,
      freshConcrete: input.freshConcrete,
      mechanical: {
        measuredCompressiveStrength: input.measuredStrength,
        predictedBeforeTest: input.predictedStrength,
        predictionModel: input.predictionModel ?? "recommande",
        ...errors,
      },
      testDate: input.testDate,
      comment: input.comment,
      source: input.source,
      active: true,
      formulation: draft,
      materialSnapshot: materialSnapshot(draft, materials),
      computed,
      predictedStrength: input.predictedStrength,
      measuredStrength: input.measuredStrength,
      validationWarnings: validateExperimentInput({
        draft,
        computed,
        measuredStrength: input.measuredStrength,
        predictedStrength: input.predictedStrength,
        freshConcrete: input.freshConcrete,
      }),
    };
    updateDatabase((state) => addExperiment(state, experiment));
  };

  const replaceDatabase = (next: LocalDatabaseState) => {
    try {
      setDatabase(replaceLocalDatabase(next));
      setAppMessage({ type: "success", text: t("app.importSuccess") });
    } catch (error) {
      const text = error instanceof Error ? error.message : t("app.saveFailed");
      setAppMessage({ type: "error", text });
    }
  };

  const activeUserExperiments = database.experiments.filter((item) => item.active);

  return (
    <div className="appShell">
      <aside className="sidebar">
        <div className="brandBlock">
          <span className="brandKicker">{t("app.kicker")}</span>
          <h1>{t("app.title")}</h1>
          <div className="languageSwitch" aria-label={t("language.switchLabel")}>
            <button
              type="button"
              className={language === "fr" ? "active" : ""}
              onClick={() => setLanguage("fr")}
            >
              {t("language.fr")}
            </button>
            <button
              type="button"
              className={language === "en" ? "active" : ""}
              onClick={() => setLanguage("en")}
            >
              {t("language.en")}
            </button>
          </div>
        </div>
        <nav className="navList">
          {sections.map((section) => {
            const Icon = section.icon;
            return (
              <button
                key={section.key}
                className={`navButton ${activeSection === section.key ? "active" : ""}`}
                onClick={() => setActiveSection(section.key)}
                type="button"
              >
                <Icon size={18} />
                <span>{t(section.labelKey)}</span>
              </button>
            );
          })}
        </nav>
        <div className="sidebarStats">
          <span>{t("app.initialFormulations", { count: baseAppData.datasetRows.length })}</span>
          <strong>{t("app.activeUserTrials", { count: activeUserExperiments.length })}</strong>
        </div>
      </aside>

      <main className="workspace">
        {appMessage && (
          <div className={`appMessage ${appMessage.type}`} role="status">
            <span>{appMessage.text}</span>
            <button type="button" onClick={() => setAppMessage(null)} aria-label="Fermer le message">
              {t("app.close")}
            </button>
          </div>
        )}
        {activeSection === "dashboard" && (
          <Dashboard
            computed={computed}
            predictions={predictions}
            database={database}
            onLoadExample={loadExample}
            onNavigate={setActiveSection}
          />
        )}
        {activeSection === "direct" && (
          <DirectFormulation
            draft={draft}
            materials={materials}
            computed={computed}
            predictions={predictions}
            onDraftChange={setDraft}
            onLoadExample={loadExample}
            onSaveSimulation={saveSimulation}
          />
        )}
        {activeSection === "inverse" && (
          <InverseFormulation
            selectedMaterials={draft.selectedMaterials}
            materials={materials}
            adaptivePoints={adaptivePoints}
            onApplyDraft={applyDraft}
          />
        )}
        {activeSection === "materials" && (
          <MaterialsManager database={database} materials={materials} onDatabaseChange={updateDatabase} />
        )}
        {activeSection === "experiment" && (
          <ExperimentPanel
            draft={draft}
            computed={computed}
            predictions={predictions}
            materials={materials}
            onSaveExperiment={saveExperiment}
          />
        )}
        {activeSection === "history" && (
          <HistoryPanel database={database} onDatabaseChange={updateDatabase} onApplyDraft={applyDraft} />
        )}
        {activeSection === "data" && <DataPanel database={database} onDatabaseChange={updateDatabase} />}
        {activeSection === "charts" && (
          <ChartsPanel
            computed={computed}
            predictions={predictions}
            database={database}
            adaptivePoints={adaptivePoints}
            materials={materials}
          />
        )}
        {activeSection === "exchange" && (
          <ExportImportPanel database={database} onDatabaseReplace={replaceDatabase} />
        )}
        {activeSection === "method" && <MethodologyPanel />}
      </main>
    </div>
  );
}
