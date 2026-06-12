import { Check, FlaskConical, Trash2 } from "lucide-react";
import { useState } from "react";
import type { FormulationDraft, LocalDatabaseState, SimulationRecord, UserExperiment } from "../../data/types";
import {
  addExperiment,
  deleteSimulation,
  makeId,
  updateSimulation,
} from "../../storage/localDatabase";
import { computeMechanicalErrors, validateExperimentInput } from "../../models/experimentValidation";
import InfoButton from "./InfoButton";
import { useI18n } from "../../i18n/i18n";

interface Props {
  database: LocalDatabaseState;
  onDatabaseChange: (updater: (state: LocalDatabaseState) => LocalDatabaseState) => void;
  onApplyDraft: (draft: FormulationDraft) => void;
}

export default function HistoryPanel({ database, onDatabaseChange, onApplyDraft }: Props) {
  const { t, language } = useI18n();
  const [actualById, setActualById] = useState<Record<string, string>>({});

  const promote = (simulation: SimulationRecord) => {
    const measured = Number(actualById[simulation.id]);
    if (!Number.isFinite(measured) || measured <= 0) return;
    const errors = computeMechanicalErrors(measured, simulation.recommendedStrength);
    const modelUsed = typeof simulation.modelUsed === "string" ? simulation.modelUsed : "recommended";
    const experiment: UserExperiment = {
      id: makeId("exp"),
      createdAt: new Date().toISOString(),
      identification: {
        name: `Simulation convertie ${new Date().toLocaleDateString("fr-FR")}`,
      },
      mechanical: {
        measuredCompressiveStrength: measured,
        predictedBeforeTest: simulation.recommendedStrength,
        predictionModel: modelUsed,
        ...errors,
      },
      source: "prediction testee",
      active: true,
      formulation: simulation.formulation,
      materialSnapshot: simulation.materialSnapshot ?? [],
      computed: simulation.computed,
      predictedStrength: simulation.recommendedStrength,
      measuredStrength: measured,
      comment: simulation.comment,
      validationWarnings: validateExperimentInput({
        draft: simulation.formulation,
        computed: simulation.computed,
        measuredStrength: measured,
        predictedStrength: simulation.recommendedStrength,
      }),
    };
    onDatabaseChange((state) =>
      addExperiment(
        updateSimulation(state, { ...simulation, status: "converted_to_experiment", measuredStrength: measured }),
        experiment,
      ),
    );
  };

  return (
    <section className="sectionStack">
      <div className="pageHeader">
        <div>
          <p className="eyebrow">{t("history.eyebrow")}</p>
          <h2>
            {t("history.title")} <InfoButton helpId="user-data-analysis" />
          </h2>
          <p>{t("history.count", { count: database.simulations.length })}</p>
        </div>
      </div>

      <article className="panel">
        <div className="historyList">
          {database.simulations.length === 0 && <p className="emptyState">{t("history.empty")}</p>}
          {database.simulations.map((simulation) => (
            <div className="historyItem" key={simulation.id}>
              <div>
                <h3>
                  {Number.isFinite(simulation.recommendedStrength)
                    ? simulation.recommendedStrength.toFixed(2)
                    : "Non disponible"}{" "}
                  MPa
                </h3>
                <p>
                  {new Date(simulation.createdAt).toLocaleString(language === "fr" ? "fr-FR" : "en-US")} -{" "}
                  {typeof simulation.modelUsed === "string" ? simulation.modelUsed : "recommended"} - Volume{" "}
                  {simulation.computed.totalVolume.toFixed(4)} m³
                </p>
                <small>
                  W/C {simulation.computed.wc.toFixed(3)} - W/L {simulation.computed.wl.toFixed(3)} - G/L{" "}
                  {simulation.computed.gl.toFixed(3)}
                  {simulation.measuredStrength ? ` - ${t("history.real")} ${simulation.measuredStrength.toFixed(2)} MPa` : ""}
                  {!simulation.measuredStrength ? ` - ${t("history.unvalidated")}` : ""}
                </small>
              </div>
              <div className="historyActions">
                <button onClick={() => onApplyDraft(simulation.formulation)} type="button" title={t("history.reload")}>
                  <FlaskConical size={16} />
                </button>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder={t("history.realMpa")}
                  value={actualById[simulation.id] ?? ""}
                  onChange={(event) => setActualById({ ...actualById, [simulation.id]: event.target.value })}
                />
                <button onClick={() => promote(simulation)} type="button" title={t("history.convert")}>
                  <Check size={16} />
                </button>
                <button
                  onClick={() => onDatabaseChange((state) => deleteSimulation(state, simulation.id))}
                  type="button"
                  title={t("history.delete")}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </article>
    </section>
  );
}
