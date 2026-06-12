import { X } from "lucide-react";
import type { ReactNode } from "react";
import { formulationSlots, slotLabel } from "../../data/materials";
import type { ChartPoint, FormulationRecord } from "../../models/chartData";
import { useI18n } from "../../i18n/i18n";

interface Props {
  point: ChartPoint | null;
  onClose: () => void;
}

export default function ChartPointDetails({ point, onClose }: Props) {
  const { t, language } = useI18n();
  if (!point) return null;
  const record = point.fullData;
  const sourceText: Record<FormulationRecord["source"], string> = {
    base: t("detail.initial"),
    simulation: t("detail.simulation"),
    user_experiment: t("detail.userExperiment"),
    import: t("detail.import"),
  };
  const errorAbsolute =
    point.absoluteError ??
    (Number.isFinite(record.measuredStrength) && Number.isFinite(record.predictedStrength)
      ? Math.abs((record.predictedStrength as number) - (record.measuredStrength as number))
      : undefined);
  const errorRelative =
    point.relativeErrorPct ??
    (Number.isFinite(errorAbsolute) && Number.isFinite(record.measuredStrength)
      ? ((errorAbsolute as number) / Math.max(1, Math.abs(record.measuredStrength as number))) * 100
      : undefined);

  return (
    <>
      <aside className="methodologyDrawer chartDetailsDrawer" role="dialog" aria-label={t("detail.title")}>
        <div className="drawerHeader">
          <div>
            <span className={`sourceBadge ${record.source}`}>{sourceText[record.source]}</span>
            <p className="eyebrow">{t("detail.title")}</p>
            <h2>{record.label}</h2>
            <p className="chartNote">
              {t("detail.point")}: {point.xMetric} = {formatNumber(point.x)}; {point.yMetric} = {formatNumber(point.y)}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label={t("common.close")}>
            <X size={18} />
          </button>
        </div>

        {record.source === "simulation" && (
          <div className="warningBox">
            <strong>{t("detail.simulationWarningTitle")}</strong>
            <p>{t("detail.simulationWarningText")}</p>
          </div>
        )}
        {(record.source === "user_experiment" || record.source === "import") && (
          <div className="statusOk">{t("detail.experimentStatus")}</div>
        )}

        <DetailSection title={t("detail.identification")}>
          <DetailRow label={t("detail.id")} value={record.id} />
          <DetailRow
            label={t("detail.date")}
            value={record.createdAt ? new Date(record.createdAt).toLocaleString(language === "fr" ? "fr-FR" : "en-US") : undefined}
          />
          <DetailRow label={t("detail.modelUsed")} value={record.modelUsed} />
          <DetailRow label={t("detail.testAge")} value={record.identification?.ageLabel ?? record.ageLabel} />
          <DetailRow label={t("detail.operatorGroup")} value={[record.identification?.operator, record.identification?.group].filter(Boolean).join(" / ")} />
        </DetailSection>

        <DetailSection title={t("detail.strengthsErrors")}>
          <DetailRow label={t("detail.predictedStrength")} value={formatUnit(record.predictedStrength, "MPa")} />
          <DetailRow label={t("detail.measuredStrength")} value={formatUnit(record.measuredStrength, "MPa")} />
          <DetailRow label={t("detail.absoluteError")} value={formatUnit(errorAbsolute, "MPa")} />
          <DetailRow label={t("detail.relativeError")} value={formatUnit(errorRelative, "%")} />
          <DetailRow label={t("detail.confidence")} value={formatUnit(record.confidence, "%")} />
        </DetailSection>

        <DetailSection title={t("detail.ratiosVolumes")}>
          <DetailRow label={t("direct.totalMass")} value={formatUnit(record.computed.totalMass, "kg")} />
          <DetailRow label={t("direct.totalVolume")} value={formatUnit(record.computed.totalVolume, "m³", 4)} />
          <DetailRow label={t("direct.binder")} value={formatUnit(record.computed.liant, "kg")} />
          <DetailRow label="W/C" value={formatUnit(record.computed.wc, "", 3)} />
          <DetailRow label="W/L" value={formatUnit(record.computed.wl, "", 3)} />
          <DetailRow label="G/L" value={formatUnit(record.computed.gl, "", 3)} />
        </DetailSection>

        <DetailSection title={t("detail.masses")}>
          {formulationSlots.map(({ slot }) => (
            <DetailRow
              key={slot}
              label={slotLabel(slot)}
              value={formatUnit(record.formulation.masses[slot], "kg/m³")}
            />
          ))}
        </DetailSection>

        <DetailSection title={t("detail.materials")}>
          {record.materialSnapshot.length ? (
            record.materialSnapshot.map((material) => (
              <DetailRow
                key={`${material.slot}-${material.materialId}`}
                label={slotLabel(material.slot)}
                value={`${material.materialName || t("common.notProvided")} (${formatUnit(material.density, "kg/m³", 0)})`}
              />
            ))
          ) : (
            <DetailRow label={t("detail.materials")} value={t("common.notProvided")} />
          )}
        </DetailSection>

        <DetailSection title={t("detail.freshConcrete")}>
          <DetailRow label="Slump" value={formatUnit(record.freshConcrete?.slumpMm, "mm", 0)} />
          <DetailRow label="Slump flow" value={formatUnit(record.freshConcrete?.slumpFlowMm, "mm", 0)} />
          <DetailRow label="T500" value={formatUnit(record.freshConcrete?.t500Seconds, "s", 1)} />
          <DetailRow label={t("detail.freshDensity")} value={formatUnit(record.freshConcrete?.freshDensityKgM3, "kg/m³", 0)} />
          <DetailRow label={t("detail.airContent")} value={formatUnit(record.freshConcrete?.airContentPct, "%", 1)} />
          <DetailRow label={t("detail.concreteTemperature")} value={formatUnit(record.freshConcrete?.concreteTemperatureC, "°C", 1)} />
          <DetailRow label="Cure" value={record.freshConcrete?.curingConditions} />
          <DetailRow label="Compactage" value={record.freshConcrete?.compactionMode} />
          <DetailRow label={t("detail.specimen")} value={[record.freshConcrete?.specimenType, record.freshConcrete?.specimenDimensions].filter(Boolean).join(" ")} />
        </DetailSection>

        <DetailSection title={t("detail.commentsWarnings")}>
          <DetailRow label={t("detail.comment")} value={record.comment} />
          {(record.warnings ?? []).length ? (
            <ul className="warningList">
              {record.warnings?.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          ) : (
            <DetailRow label={t("common.warning")} value={t("detail.noWarnings")} />
          )}
        </DetailSection>
      </aside>
      <button className="drawerBackdrop" aria-label={t("common.close")} onClick={onClose} />
    </>
  );
}

function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="detailSection">
      <h3>{title}</h3>
      <div className="detailGrid">{children}</div>
    </section>
  );
}

function DetailRow({ label, value }: { label: string; value: unknown }) {
  const { t } = useI18n();
  return (
    <div>
      <span>{label}</span>
      <strong>{formatValue(value, t("common.notProvided"))}</strong>
    </div>
  );
}

function formatUnit(value: unknown, unit: string, digits = 2) {
  if (!Number.isFinite(Number(value))) return undefined;
  const formatted = Number(value).toFixed(digits);
  return unit ? `${formatted} ${unit}` : formatted;
}

function formatNumber(value: number) {
  return Number.isFinite(value) ? value.toFixed(2) : "n/a";
}

function formatValue(value: unknown, fallback: string) {
  if (value == null || value === "") return fallback;
  if (typeof value === "number") return Number.isFinite(value) ? value.toString() : fallback;
  return String(value);
}
