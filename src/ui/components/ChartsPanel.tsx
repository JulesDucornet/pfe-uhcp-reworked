import { useMemo, useState } from "react";
import { baseAppData } from "../../data/baseDataset";
import type { FormulationComputed, LocalDatabaseState, MaterialDefinition, PredictionBundle } from "../../data/types";
import type { AdaptivePoint } from "../../models/predictionEngine";
import {
  type AnalyticsModel,
  buildOverview,
  variableDefinitions,
} from "../../models/analytics";
import {
  buildFormulationRecords,
  buildPredictionChartPoints,
  buildResidualChartPoints,
  buildSimulationChartPoints,
  buildUserTimelineChartPoints,
  buildVariableChartPoints,
  calculateChartMetrics,
  filterChartPoints,
  type ChartPoint,
} from "../../models/chartData";
import { AnalysisScatterChart, type AnalysisPoint } from "./CanvasCharts";
import InfoButton, { InfoTitle } from "./InfoButton";
import ChartPointDetails from "./ChartPointDetails";
import { useI18n } from "../../i18n/i18n";

interface Props {
  computed: FormulationComputed;
  predictions: PredictionBundle;
  database: LocalDatabaseState;
  adaptivePoints: AdaptivePoint[];
  materials: MaterialDefinition[];
}

const modelOptions: Array<{ value: AnalyticsModel; labelKey: string }> = [
  { value: "ensemble", labelKey: "model.ensemble" },
  { value: "adaptive", labelKey: "model.adaptive" },
  { value: "knn", labelKey: "model.knn" },
  { value: "xgb", labelKey: "model.xgb" },
  { value: "rf", labelKey: "model.rf" },
];

export default function ChartsPanel({ computed, predictions, database, adaptivePoints, materials }: Props) {
  const { t } = useI18n();
  const [model, setModel] = useState<AnalyticsModel>("ensemble");
  const [ageFilter, setAgeFilter] = useState("all");
  const [hideOutliers, setHideOutliers] = useState(false);
  const [selectedPoint, setSelectedPoint] = useState<ChartPoint | null>(null);

  const records = useMemo(
    () => buildFormulationRecords(database, materials, model, adaptivePoints),
    [database, materials, model, adaptivePoints],
  );
  const allPoints = useMemo(() => buildPredictionChartPoints(records), [records]);
  const filteredPoints = useMemo(
    () => filterChartPoints(allPoints, ageFilter, hideOutliers),
    [allPoints, ageFilter, hideOutliers],
  );
  const residualPoints = useMemo(() => buildResidualChartPoints(filteredPoints), [filteredPoints]);
  const metrics = useMemo(() => calculateChartMetrics(filteredPoints), [filteredPoints]);
  const overview = useMemo(() => buildOverview(database), [database]);
  const ageOptions = useMemo(
    () => Array.from(new Set(allPoints.map((point) => point.ageLabel))).sort(),
    [allPoints],
  );
  const timeline = useMemo(() => buildUserTimelineChartPoints(records), [records]);
  const timelineErrors = useMemo(() => buildUserTimelineChartPoints(records, true), [records]);
  const simulationPoints = useMemo(() => buildSimulationChartPoints(records), [records]);
  const activeUserExperiments = database.experiments.filter((experiment) => experiment.active);
  const interpolatedUserCount = activeUserExperiments.filter((experiment) => experiment.computed.domainWarnings.length === 0).length;
  const inspectPoint = (point: AnalysisPoint) => setSelectedPoint(point as ChartPoint);
  const localizePoints = (points: ChartPoint[]) =>
    points.map((point) => ({ ...point, sourceLabel: t(`source.${point.source}`) }));

  return (
    <section className="sectionStack">
      <div className="pageHeader">
        <div>
          <p className="eyebrow">{t("charts.eyebrow")}</p>
          <h2>
            {t("charts.title")} <InfoButton helpId="page-analytics" />
          </h2>
          <p>{t("charts.subtitle")}</p>
          <p className="chartHint">{t("charts.clickHint")}</p>
        </div>
      </div>

      <article className="panel">
        <div className="subsectionHeader">
          <div>
            <h3>{t("charts.overview")}</h3>
            <p>{t("charts.overviewText")}</p>
          </div>
          <InfoButton helpId="interpolation-domain" />
        </div>
        <div className="metricGrid">
          <Metric label={t("charts.totalFormulations")} value={overview.total.toString()} />
          <Metric label={t("charts.initialBase")} value={overview.baseCount.toString()} />
          <Metric label={t("charts.userData")} value={overview.userCount.toString()} />
          <Metric label={t("charts.withMeasuredStrength")} value={overview.measuredCount.toString()} />
          <Metric label={t("charts.simulationsNoTrial")} value={overview.simulationsWithoutReal.toString()} />
          <Metric label={t("charts.userInterpolation")} value={`${interpolatedUserCount}/${activeUserExperiments.length}`} />
          <Metric label={t("dashboard.currentVolume")} value={`${computed.totalVolume.toFixed(4)} m³`} />
          <Metric label={t("charts.currentStatus")} value={computed.domainWarnings.length ? t("charts.extrapolation") : t("charts.interpolation")} />
        </div>
        <div className="rangeGrid">
          {Object.entries(overview.ranges).map(([label, range]) => (
            <div key={label}>
              <span>{label}</span>
              <strong>
                {range.min.toFixed(label.includes("/") ? 3 : 2)} - {range.max.toFixed(label.includes("/") ? 3 : 2)} {range.unit}
              </strong>
            </div>
          ))}
        </div>
        {computed.domainWarnings.length > 0 && (
          <div className="warningBox">
            <strong>{t("charts.currentOutOfDomain")}</strong>
            {computed.domainWarnings.map((warning) => (
              <p key={warning}>{warning}</p>
            ))}
          </div>
        )}
      </article>

      <article className="panel">
        <div className="subsectionHeader">
          <div>
            <h3>{t("charts.predictedVsMeasured")}</h3>
            <p>{t("charts.predictedVsMeasuredText")}</p>
          </div>
          <InfoButton helpId="chart-predicted-vs-real" />
        </div>
        <div className="analyticsControls">
          <label>
            <span>{t("common.model")}</span>
            <select value={model} onChange={(event) => setModel(event.target.value as AnalyticsModel)}>
              {modelOptions.map((option) => (
                <option value={option.value} key={option.value}>
                  {t(option.labelKey)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>{t("charts.age")}</span>
            <select value={ageFilter} onChange={(event) => setAgeFilter(event.target.value)}>
              <option value="all">{t("common.all")}</option>
              {ageOptions.map((age) => (
                <option value={age} key={age}>
                  {age}
                </option>
              ))}
            </select>
          </label>
          <label className="checkboxLine">
            <input type="checkbox" checked={hideOutliers} onChange={(event) => setHideOutliers(event.target.checked)} />
            <span>{t("charts.hideOutliers")}</span>
          </label>
        </div>
        <AnalysisScatterChart
          xLabel={t("charts.measuredStrengthAxis")}
          yLabel={t("charts.predictedStrengthAxis")}
          diagonal
          points={localizePoints(filteredPoints)}
          onPointClick={inspectPoint}
        />
        <div className="metricGrid smallMetrics">
          <Metric label={t("charts.pointsShown")} value={metrics.count.toString()} />
          <Metric label="MAE" value={`${metrics.mae.toFixed(2)} MPa`} />
          <Metric label="RMSE" value={`${metrics.rmse.toFixed(2)} MPa`} />
          <Metric label="R2" value={metrics.r2.toFixed(3)} />
        </div>
      </article>

      <article className="panel">
        <div className="subsectionHeader">
          <div>
            <h3>{t("charts.residuals")}</h3>
            <p>{t("charts.residualsText")}</p>
          </div>
          <InfoButton helpId="chart-residuals" />
        </div>
        <AnalysisScatterChart
          xLabel={t("charts.measuredStrengthAxis")}
          yLabel={t("charts.residualAxis")}
          zeroLine
          trend
          points={localizePoints(residualPoints)}
          onPointClick={inspectPoint}
        />
      </article>

      <article className="panel">
        <div className="subsectionHeader">
          <div>
            <h3>{t("charts.variables")}</h3>
            <p>{t("charts.variablesText")}</p>
          </div>
          <InfoButton helpId="chart-variable" />
        </div>
        <div className="chartGrid">
          {variableDefinitions.map((variable) => (
            <article className="chartSubPanel" key={variable.key}>
              <h4>
                <InfoTitle helpId={variable.helpId}>{variable.label}</InfoTitle>
              </h4>
              <AnalysisScatterChart
                xLabel={`${variable.label} (${variable.unit})`}
                yLabel={t("charts.measuredOrPredicted")}
                trend
                current={{
                  x: computed.vector[variable.vectorIndex],
                  y: predictions.recommendedValue,
                  source: "current",
                  label: t("charts.currentFormulation"),
                }}
                points={localizePoints(buildVariableChartPoints(records, variable.vectorIndex, `${variable.label} (${variable.unit})`))}
                onPointClick={inspectPoint}
              />
              <p className="chartNote">{t("charts.variableNote")}</p>
            </article>
          ))}
        </div>
      </article>

      <article className="panel">
        <div className="subsectionHeader">
          <div>
            <h3>{t("charts.correlation")}</h3>
            <p>{t("charts.correlationText")}</p>
          </div>
          <InfoButton helpId="correlation-matrix" />
        </div>
        <div className="correlationLegend">
          <span><i className="legendSwatch positive" /> {t("charts.positiveCorrelation")}</span>
          <span><i className="legendSwatch negative" /> {t("charts.negativeCorrelation")}</span>
          <span><i className="legendSwatch neutral" /> {t("charts.weakRelation")}</span>
        </div>
        <div className="heatmap">
          <div className="heatRow">
            <span />
            {baseAppData.corrLabels.map((label) => (
              <strong key={label}>{label}</strong>
            ))}
          </div>
          {baseAppData.corr.map((row, rowIndex) => (
            <div className="heatRow" key={baseAppData.corrLabels[rowIndex]}>
              <strong>{baseAppData.corrLabels[rowIndex]}</strong>
              {row.map((value, colIndex) => (
                <span key={`${rowIndex}-${colIndex}`} style={correlationStyle(value)}>
                  {value.toFixed(2)}
                </span>
              ))}
            </div>
          ))}
        </div>
      </article>

      <article className="panel">
        <div className="subsectionHeader">
          <div>
            <h3>{t("charts.modelComparison")}</h3>
            <p>{t("charts.modelComparisonText")}</p>
          </div>
          <InfoButton helpId="model-comparison" />
        </div>
        <div className="compactTable">
          <table>
            <thead>
              <tr>
                <th>{t("common.model")}</th>
                <th>{t("charts.maeTotal")}</th>
                <th>{t("charts.rmseTotal")}</th>
                <th>{t("charts.r2Total")}</th>
                <th>{t("charts.basePoints")}</th>
                <th>{t("charts.userMae")}</th>
                <th>{t("charts.userPoints")}</th>
              </tr>
            </thead>
            <tbody>
              {modelOptions.map((option) => {
                const optionRecords = buildFormulationRecords(database, materials, option.value, adaptivePoints);
                const points = buildPredictionChartPoints(optionRecords);
                const baseMetrics = calculateChartMetrics(points.filter((point) => point.fullData.source === "base"));
                const userMetrics = calculateChartMetrics(points.filter((point) => point.fullData.source !== "base"));
                const allMetrics = calculateChartMetrics(points);
                return (
                  <tr key={option.value}>
                    <td>{t(option.labelKey)}</td>
                    <td>{allMetrics.mae.toFixed(2)}</td>
                    <td>{allMetrics.rmse.toFixed(2)}</td>
                    <td>{allMetrics.r2.toFixed(3)}</td>
                    <td>{baseMetrics.count}</td>
                    <td>{userMetrics.count ? userMetrics.mae.toFixed(2) : "-"}</td>
                    <td>{userMetrics.count}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="chartNote">
          {t("charts.modelFrozenNote")}
        </p>
      </article>

      <article className="panel">
        <div className="subsectionHeader">
          <div>
            <h3>{t("charts.userAnalysis")}</h3>
            <p>{t("charts.userAnalysisText")}</p>
          </div>
          <InfoButton helpId="user-data-analysis" />
        </div>
        {timeline.length ? (
          <div className="twoColumn">
            <div>
              <h4>{t("charts.measuredOverTime")}</h4>
              <AnalysisScatterChart
                xLabel={t("charts.order")}
                yLabel={t("charts.measuredStrengthAxis")}
                trend
                points={localizePoints(timeline)}
                onPointClick={inspectPoint}
              />
            </div>
            <div>
              <h4>{t("charts.absoluteErrorOverTime")}</h4>
              <AnalysisScatterChart
                xLabel={t("charts.order")}
                yLabel={t("charts.absoluteErrorAxis")}
                trend
                points={localizePoints(timelineErrors)}
                onPointClick={inspectPoint}
              />
            </div>
          </div>
        ) : (
          <div className="emptyState">{t("charts.noUserTrial")}</div>
        )}
      </article>

      <article className="panel">
        <div className="subsectionHeader">
          <div>
            <h3>{t("charts.simulationAnalysis")}</h3>
            <p>{t("charts.simulationAnalysisText")}</p>
          </div>
          <InfoButton helpId="user-data-analysis" />
        </div>
        {simulationPoints.length ? (
          <AnalysisScatterChart
            xLabel={t("charts.order")}
            yLabel={t("charts.predictedStrengthAxis")}
            trend
            points={localizePoints(simulationPoints)}
            onPointClick={inspectPoint}
          />
        ) : (
          <div className="emptyState">{t("charts.noSimulation")}</div>
        )}
      </article>

      <ChartPointDetails point={selectedPoint} onClose={() => setSelectedPoint(null)} />
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="metricCard compact">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function correlationStyle(value: number) {
  const alpha = 0.12 + Math.abs(value) * 0.72;
  return {
    background: value >= 0 ? `rgba(37, 99, 235, ${alpha})` : `rgba(180, 35, 24, ${alpha})`,
    color: Math.abs(value) > 0.55 ? "#fff" : "#172033",
  };
}
