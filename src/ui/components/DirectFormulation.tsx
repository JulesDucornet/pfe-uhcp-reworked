import { RotateCcw, Save } from "lucide-react";
import { formulationSlots, slotLabel } from "../../data/materials";
import type {
  FormulationComputed,
  FormulationDraft,
  FormulationSlot,
  MaterialDefinition,
  PredictionBundle,
} from "../../data/types";
import { isVolumeValid } from "../../models/formulation";
import InfoButton, { InfoTitle } from "./InfoButton";
import { useI18n } from "../../i18n/i18n";

interface Props {
  draft: FormulationDraft;
  materials: MaterialDefinition[];
  computed: FormulationComputed;
  predictions: PredictionBundle;
  onDraftChange: (draft: FormulationDraft) => void;
  onLoadExample: () => void;
  onSaveSimulation: () => void;
}

export default function DirectFormulation({
  draft,
  materials,
  computed,
  predictions,
  onDraftChange,
  onLoadExample,
  onSaveSimulation,
}: Props) {
  const { t } = useI18n();
  const ready = isVolumeValid(computed.totalVolume);
  const hasPrediction = ready && Number.isFinite(predictions.recommendedValue);
  const predictionLabel = (key: string) =>
    key === "knn"
      ? t("model.knn")
      : key === "xgb"
        ? t("model.xgb")
        : key === "rf"
          ? t("model.rf")
          : t("model.adaptive");
  const predictionDetails = (details?: string) => {
    const match = details?.match(/(\d+)\D+(\d+)/);
    if (!match) return details;
    return t("direct.adaptiveDetails", { neighbors: match[1], userPoints: match[2] });
  };

  const setMass = (slot: FormulationSlot, value: number) => {
    onDraftChange({ ...draft, masses: { ...draft.masses, [slot]: Math.max(0, value || 0) } });
  };

  const setMaterial = (slot: FormulationSlot, materialId: string) => {
    onDraftChange({ ...draft, selectedMaterials: { ...draft.selectedMaterials, [slot]: materialId } });
  };

  return (
    <section className="sectionStack">
      <div className="pageHeader">
        <div>
          <p className="eyebrow">{t("direct.eyebrow")}</p>
          <h2>
            {t("direct.title")} <InfoButton helpId="page-direct" />
          </h2>
          <p>{t("direct.subtitle")}</p>
        </div>
        <div className="headerActions">
          <button onClick={onLoadExample} type="button">
            <RotateCcw size={18} />
            {t("direct.validExample")}
          </button>
          <button
            className="primaryButton"
            onClick={() => onSaveSimulation()}
            type="button"
            disabled={!hasPrediction}
            title={hasPrediction ? t("direct.saveTitleReady") : t("direct.saveTitleBlocked")}
          >
            <Save size={18} />
            {t("direct.saveSimulation")}
          </button>
        </div>
      </div>

      <div className="twoColumn wideLeft">
        <article className="panel">
          <h3>
            <InfoTitle helpId="cement">{t("direct.massesMaterials")}</InfoTitle>
          </h3>
          <div className="formulationGrid">
            {formulationSlots.map(({ slot, modelNote }) => {
              const available = materials.filter((material) => material.slot === slot && material.active);
              return (
                <label className="formulationField" key={slot}>
                  <span>{slotLabel(slot)}</span>
                  <select value={draft.selectedMaterials[slot]} onChange={(event) => setMaterial(slot, event.target.value)}>
                    {available.length === 0 && <option value="">{t("direct.noActiveMaterial")}</option>}
                    {available.map((material) => (
                      <option value={material.id} key={material.id}>
                        {material.name} - {material.density} kg/m³
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={draft.masses[slot] || ""}
                    onChange={(event) => setMass(slot, Number(event.target.value))}
                    placeholder="0.00"
                  />
                  <small>{modelNote}</small>
                </label>
              );
            })}
          </div>
        </article>

        <aside className="panel">
          <h3>
            <InfoTitle helpId="volume-total">{t("direct.calculations")}</InfoTitle>
          </h3>
          <div className="metricGrid smallMetrics">
            <Metric label={t("direct.totalMass")} value={`${computed.totalMass.toFixed(2)} kg`} helpId="volume-total" />
            <Metric label={t("direct.totalVolume")} value={`${computed.totalVolume.toFixed(4)} m³`} helpId="volume-total" />
            <Metric label={t("direct.binder")} value={`${computed.liant.toFixed(2)} kg`} helpId="wl" />
            <Metric label="G/L" value={computed.gl.toFixed(3)} helpId="gl" />
            <Metric label="W/C" value={computed.wc.toFixed(3)} helpId="wc" />
            <Metric label="W/L" value={computed.wl.toFixed(3)} helpId="wl" />
          </div>
          <WarningList title={t("direct.controls")} warnings={[...computed.warnings, ...computed.domainWarnings]} />
        </aside>
      </div>

      <article className="panel">
        <div className="panelHeader">
          <h3>
            <InfoTitle helpId="predicted-strength">{t("direct.predictions")}</InfoTitle>
          </h3>
          <strong>{ready ? `${predictions.recommendedValue.toFixed(2)} MPa` : t("dashboard.notReady")}</strong>
        </div>
        {ready ? (
          <div className="predictionGrid">
            {predictions.predictions.map((prediction) => (
              <div className="predictionCard" key={prediction.key}>
                <span>{predictionLabel(prediction.key)}</span>
                <strong>{prediction.value.toFixed(2)} MPa</strong>
                <small>
                  {prediction.confidence
                    ? t("direct.confidence", { value: prediction.confidence.toFixed(0) })
                    : t("direct.referenceModelFrozen")}
                </small>
                {prediction.details && <small>{predictionDetails(prediction.details)}</small>}
              </div>
            ))}
          </div>
        ) : (
          <div className="warningBox">
            <strong>{t("direct.predictionBlocked")}</strong>
            <p>{t("direct.volumeRequirement")}</p>
          </div>
        )}
      </article>
    </section>
  );
}

function Metric({ label, value, helpId }: { label: string; value: string; helpId?: string }) {
  return (
    <div className="metricCard compact">
      <span>
        {label} {helpId && <InfoButton helpId={helpId} />}
      </span>
      <strong>{value}</strong>
    </div>
  );
}

export function WarningList({ title, warnings }: { title: string; warnings: string[] }) {
  const { t } = useI18n();
  if (warnings.length === 0) return <div className="statusOk">{t("direct.noWarning", { title })}</div>;
  return (
    <div className="warningBox">
      <strong>{title}</strong>
      {warnings.map((warning) => (
        <p key={warning}>{warning}</p>
      ))}
    </div>
  );
}
