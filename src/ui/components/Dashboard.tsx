import { ArrowRight, FlaskConical, Save } from "lucide-react";
import { baseAppData } from "../../data/baseDataset";
import type { FormulationComputed, LocalDatabaseState, PredictionBundle } from "../../data/types";
import { isVolumeValid } from "../../models/formulation";
import InfoButton from "./InfoButton";
import { useI18n } from "../../i18n/i18n";

interface Props {
  computed: FormulationComputed;
  predictions: PredictionBundle;
  database: LocalDatabaseState;
  onLoadExample: () => void;
  onNavigate: (section: "direct" | "inverse" | "materials" | "experiment" | "charts") => void;
}

export default function Dashboard({ computed, predictions, database, onLoadExample, onNavigate }: Props) {
  const { t } = useI18n();
  const userActive = database.experiments.filter((item) => item.active).length;
  const localMaterials = database.materials.length;
  const ready = isVolumeValid(computed.totalVolume);

  return (
    <section className="sectionStack">
      <div className="pageHeader">
        <div>
          <p className="eyebrow">{t("dashboard.eyebrow")}</p>
          <h2>
            {t("dashboard.title")} <InfoButton helpId="page-dashboard" />
          </h2>
          <p>{t("dashboard.subtitle")}</p>
        </div>
        <div className="headerActions">
          <button className="primaryButton" onClick={onLoadExample} type="button">
            <FlaskConical size={18} />
            {t("dashboard.loadExample")}
          </button>
          <button onClick={() => onNavigate("inverse")} type="button">
            <ArrowRight size={18} />
            {t("dashboard.inverse")}
          </button>
        </div>
      </div>

      <div className="metricGrid dashboardMetrics">
        <article className="metricCard emphasis">
          <span>{t("dashboard.recommendedStrength")}</span>
          <strong>{ready ? `${predictions.recommendedValue.toFixed(2)} MPa` : t("dashboard.notReady")}</strong>
          <small>{ready ? t("dashboard.referenceAdaptive") : t("dashboard.formulationRequired")}</small>
        </article>
        <article className="metricCard">
          <span>{t("dashboard.currentVolume")}</span>
          <strong>{computed.totalVolume.toFixed(4)} m³</strong>
          <small>{computed.warnings.length ? t("dashboard.checkNeeded") : t("dashboard.readySimulation")}</small>
        </article>
        <article className="metricCard">
          <span>{t("dashboard.initialBase")}</span>
          <strong>{baseAppData.datasetRows.length}</strong>
          <small>{t("dashboard.preservedFormulations")}</small>
        </article>
        <article className="metricCard">
          <span>{t("dashboard.userData")}</span>
          <strong>{userActive}</strong>
          <small>{t("dashboard.addedMaterials", { count: localMaterials })}</small>
        </article>
      </div>

      <div className="twoColumn">
        <article className="panel">
          <h3>{t("dashboard.quickActions")}</h3>
          <div className="actionGrid">
            <button onClick={() => onNavigate("direct")} type="button">
              <FlaskConical size={18} />
              {t("dashboard.formulatePredict")}
            </button>
            <button onClick={() => onNavigate("experiment")} type="button">
              <Save size={18} />
              {t("dashboard.addTrial")}
            </button>
            <button onClick={() => onNavigate("materials")} type="button">
              <ArrowRight size={18} />
              {t("dashboard.manageMaterials")}
            </button>
            <button onClick={() => onNavigate("charts")} type="button">
              <ArrowRight size={18} />
              {t("dashboard.viewAnalyses")}
            </button>
          </div>
        </article>

        <article className="panel">
          <h3>{t("dashboard.modelQuality")}</h3>
          <div className="compactTable">
            <table>
              <thead>
                <tr>
                  <th>{t("common.model")}</th>
                  <th>R2</th>
                  <th>RMSE</th>
                  <th>MAE</th>
                </tr>
              </thead>
              <tbody>
                {Object.values(baseAppData.metrics).map((metric) => (
                  <tr key={metric.label}>
                    <td>{metric.label}</td>
                    <td>{metric.r2.toFixed(3)}</td>
                    <td>{metric.rmse.toFixed(2)}</td>
                    <td>{metric.mae.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      </div>
    </section>
  );
}
