import { Save } from "lucide-react";
import { useMemo, useState } from "react";
import type {
  ExperimentIdentification,
  FormulationComputed,
  FormulationDraft,
  FreshConcreteMeasurements,
  MaterialDefinition,
  PredictionBundle,
  TestAgePreset,
  UserExperiment,
} from "../../data/types";
import { materialSnapshot } from "../../models/formulation";
import { computeMechanicalErrors, validateExperimentInput } from "../../models/experimentValidation";
import { WarningList } from "./DirectFormulation";
import InfoButton, { InfoTitle } from "./InfoButton";

interface Props {
  draft: FormulationDraft;
  computed: FormulationComputed;
  predictions: PredictionBundle;
  materials: MaterialDefinition[];
  onSaveExperiment: (input: {
    measuredStrength: number;
    predictedStrength: number;
    source: UserExperiment["source"];
    identification?: ExperimentIdentification;
    freshConcrete?: FreshConcreteMeasurements;
    predictionModel?: string;
    testDate?: string;
    comment?: string;
  }) => void;
}

const ageOptions: TestAgePreset[] = ["1j", "3j", "7j", "28j", "56j", "90j", "personnalise"];

const yesNoUnknown = ["indetermine", "oui", "non"] as const;

export default function ExperimentPanel({ draft, computed, predictions, materials, onSaveExperiment }: Props) {
  const [identification, setIdentification] = useState<ExperimentIdentification>({
    name: "",
    ageLabel: "28j",
    concreteAgeDays: 28,
  });
  const [freshConcrete, setFreshConcrete] = useState<FreshConcreteMeasurements>({});
  const [measuredStrength, setMeasuredStrength] = useState("");
  const [predictedBeforeTest, setPredictedBeforeTest] = useState(() => predictions.recommendedValue.toFixed(2));
  const [predictionModel, setPredictionModel] = useState("recommande");
  const [source, setSource] = useState<UserExperiment["source"]>("essai laboratoire");
  const [comment, setComment] = useState("");

  const measured = Number(measuredStrength);
  const predicted = Number(predictedBeforeTest);
  const errors = computeMechanicalErrors(measured, predicted);
  const snapshot = materialSnapshot(draft, materials).filter((item) => draft.masses[item.slot] > 0);
  const validationWarnings = useMemo(
    () =>
      validateExperimentInput({
        draft,
        computed,
        measuredStrength: Number.isFinite(measured) && measured > 0 ? measured : undefined,
        predictedStrength: Number.isFinite(predicted) && predicted > 0 ? predicted : predictions.recommendedValue,
        freshConcrete,
      }),
    [draft, computed, measured, predicted, predictions.recommendedValue, freshConcrete],
  );

  const save = () => {
    if (!Number.isFinite(measured) || measured <= 0) return;
    onSaveExperiment({
      measuredStrength: measured,
      predictedStrength: Number.isFinite(predicted) && predicted > 0 ? predicted : predictions.recommendedValue,
      source,
      identification,
      freshConcrete,
      predictionModel,
      testDate: identification.compressionTestDate,
      comment,
    });
    setMeasuredStrength("");
    setComment("");
  };

  const setId = <K extends keyof ExperimentIdentification>(key: K, value: ExperimentIdentification[K]) => {
    setIdentification((current) => ({ ...current, [key]: value }));
  };

  const setFresh = <K extends keyof FreshConcreteMeasurements>(key: K, value: FreshConcreteMeasurements[K]) => {
    setFreshConcrete((current) => ({ ...current, [key]: value }));
  };

  const setNumberFresh = <K extends keyof FreshConcreteMeasurements>(key: K, value: string) => {
    setFresh(key, (value === "" ? undefined : Number(value)) as FreshConcreteMeasurements[K]);
  };

  const updateAge = (ageLabel: TestAgePreset) => {
    const presetDays = ageLabel === "personnalise" ? identification.concreteAgeDays : Number(ageLabel.replace("j", ""));
    setIdentification((current) => ({ ...current, ageLabel, concreteAgeDays: presetDays }));
  };

  return (
    <section className="sectionStack">
      <div className="pageHeader">
        <div>
          <p className="eyebrow">Apprentissage local</p>
          <h2>
            Ajouter un resultat experimental <InfoButton helpId="page-experiment" />
          </h2>
          <p>Les essais actifs enrichissent le KNN adaptatif local; les modeles XGBoost et foret aleatoire restent figes.</p>
        </div>
      </div>

      <div className="twoColumn wideLeft">
        <div className="sectionStack">
          <article className="panel">
            <h3>
              <InfoTitle helpId="page-experiment">Identification de l'essai</InfoTitle>
            </h3>
            <div className="filtersGrid">
              <TextField label="Nom de l'essai" value={identification.name ?? ""} onChange={(value) => setId("name", value)} />
              <TextField label="Operateur ou groupe" value={identification.operator ?? ""} onChange={(value) => setId("operator", value)} />
              <DateField label="Date de formulation" value={identification.formulationDate ?? ""} onChange={(value) => setId("formulationDate", value)} />
              <DateField label="Date de betonnage" value={identification.castingDate ?? ""} onChange={(value) => setId("castingDate", value)} />
              <DateField label="Date du test compression" value={identification.compressionTestDate ?? ""} onChange={(value) => setId("compressionTestDate", value)} />
              <label>
                <span>
                  Age d'essai <InfoButton helpId="curing-age" />
                </span>
                <select value={identification.ageLabel ?? "28j"} onChange={(event) => updateAge(event.target.value as TestAgePreset)}>
                  {ageOptions.map((age) => (
                    <option key={age} value={age}>
                      {age}
                    </option>
                  ))}
                </select>
              </label>
              <NumberField
                label="Age personnalise (jours)"
                value={identification.concreteAgeDays}
                onChange={(value) => setId("concreteAgeDays", value)}
              />
              <label>
                <span>Source</span>
                <select value={source} onChange={(event) => setSource(event.target.value as UserExperiment["source"])}>
                  <option value="essai laboratoire">Essai laboratoire</option>
                  <option value="prediction testee">Prediction testee</option>
                  <option value="saisie manuelle">Saisie manuelle</option>
                  <option value="import Excel/CSV">Import Excel/CSV</option>
                </select>
              </label>
            </div>
          </article>

          <article className="panel">
            <h3>
              <InfoTitle helpId="fresh-density">Mesures avant betonnage / beton frais</InfoTitle>
            </h3>
            <div className="filtersGrid">
              <NumberField label="Slump (mm)" helpId="slump" value={freshConcrete.slumpMm} onChange={(value) => setFresh("slumpMm", value)} />
              <NumberField label="Slump flow (mm)" helpId="slump-flow" value={freshConcrete.slumpFlowMm} onChange={(value) => setFresh("slumpFlowMm", value)} />
              <NumberField label="T500 (s)" helpId="t500" value={freshConcrete.t500Seconds} onChange={(value) => setFresh("t500Seconds", value)} />
              <NumberField label="Masse volumique fraiche (kg/m3)" helpId="fresh-density" value={freshConcrete.freshDensityKgM3} onChange={(value) => setFresh("freshDensityKgM3", value)} />
              <NumberField label="Temperature beton (C)" helpId="temperature" value={freshConcrete.concreteTemperatureC} onChange={(value) => setFresh("concreteTemperatureC", value)} />
              <NumberField label="Temperature ambiante (C)" helpId="temperature" value={freshConcrete.ambientTemperatureC} onChange={(value) => setFresh("ambientTemperatureC", value)} />
              <NumberField label="Humidite ambiante (%)" value={freshConcrete.ambientHumidityPct} onChange={(value) => setFresh("ambientHumidityPct", value)} />
              <NumberField label="Teneur en air (%)" helpId="air-content" value={freshConcrete.airContentPct} onChange={(value) => setFresh("airContentPct", value)} />
              <EnumField label="Segregation" helpId="segregation" value={freshConcrete.segregation ?? "indetermine"} options={yesNoUnknown} onChange={(value) => setFresh("segregation", value)} />
              <EnumField label="Ressuage / bleeding" helpId="bleeding" value={freshConcrete.bleeding ?? "indetermine"} options={yesNoUnknown} onChange={(value) => setFresh("bleeding", value)} />
              <label>
                <span>Ouvrabilite qualitative</span>
                <select value={freshConcrete.workability ?? ""} onChange={(event) => setFresh("workability", event.target.value as FreshConcreteMeasurements["workability"])}>
                  <option value="">Non renseigne</option>
                  {["tres ferme", "ferme", "plastique", "fluide", "tres fluide", "autoplacant"].map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>
              <NumberField label="Temps de malaxage (s)" value={freshConcrete.mixingTimeSeconds} onChange={(value) => setFresh("mixingTimeSeconds", value)} />
              <NumberField label="Temps avant mise en moule (min)" value={freshConcrete.timeToMoldingMinutes} onChange={(value) => setFresh("timeToMoldingMinutes", value)} />
              <label>
                <span>Type d'eprouvette</span>
                <select value={freshConcrete.specimenType ?? ""} onChange={(event) => setFresh("specimenType", event.target.value as FreshConcreteMeasurements["specimenType"])}>
                  <option value="">Non renseigne</option>
                  {["cylindre", "cube", "prisme", "autre"].map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>
              <TextField label="Dimensions eprouvette" value={freshConcrete.specimenDimensions ?? ""} onChange={(value) => setFresh("specimenDimensions", value)} />
              <label>
                <span>
                  Compactage <InfoButton helpId="compaction" />
                </span>
                <select value={freshConcrete.compactionMode ?? ""} onChange={(event) => setFresh("compactionMode", event.target.value as FreshConcreteMeasurements["compactionMode"])}>
                  <option value="">Non renseigne</option>
                  {["aucune", "table vibrante", "aiguille vibrante", "damage manuel", "autre"].map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>
                  Conditions de cure <InfoButton helpId="curing-age" />
                </span>
                <select value={freshConcrete.curingConditions ?? ""} onChange={(event) => setFresh("curingConditions", event.target.value as FreshConcreteMeasurements["curingConditions"])}>
                  <option value="">Non renseigne</option>
                  {["eau", "chambre humide", "air ambiant", "autre"].map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>
              <NumberField label="Temperature de cure (C)" helpId="temperature" value={freshConcrete.curingTemperatureC} onChange={(value) => setFresh("curingTemperatureC", value)} />
            </div>
            <label className="fullWidthField">
              <span>Commentaires sur anomalies experimentales</span>
              <textarea value={freshConcrete.anomalyComment ?? ""} onChange={(event) => setFresh("anomalyComment", event.target.value)} />
            </label>
          </article>
        </div>

        <aside className="sectionStack">
          <article className="panel">
            <h3>
              <InfoTitle helpId="measured-strength">Resultats mecaniques</InfoTitle>
            </h3>
            <div className="stackedForm">
              <NumberField
                label="Resistance mesuree (MPa)"
                helpId="measured-strength"
                value={measuredStrength === "" ? undefined : measured}
                onTextChange={setMeasuredStrength}
              />
              <NumberField
                label="Resistance predite avant essai (MPa)"
                helpId="predicted-strength"
                value={predictedBeforeTest === "" ? undefined : predicted}
                onTextChange={setPredictedBeforeTest}
              />
              <label>
                <span>Modele utilise</span>
                <select value={predictionModel} onChange={(event) => setPredictionModel(event.target.value)}>
                  <option value="recommande">Moyenne recommandee</option>
                  <option value="knn">KNN reference</option>
                  <option value="xgb">XGBoost reference</option>
                  <option value="rf">Foret aleatoire reference</option>
                  <option value="adaptive">Moteur adaptatif local</option>
                </select>
              </label>
              <div className="metricGrid smallMetrics">
                <Metric label="Erreur absolue" value={errors.absoluteError == null ? "Non calculee" : `${errors.absoluteError.toFixed(2)} MPa`} helpId="absolute-error" />
                <Metric label="Erreur relative" value={errors.relativeErrorPct == null ? "Non calculee" : `${errors.relativeErrorPct.toFixed(1)}%`} helpId="relative-error" />
              </div>
              <label>
                <span>Commentaire libre</span>
                <textarea value={comment} onChange={(event) => setComment(event.target.value)} />
              </label>
              <button className="primaryButton" onClick={save} type="button">
                <Save size={18} />
                Enregistrer l'essai
              </button>
            </div>
          </article>

          <article className="panel">
            <h3>
              <InfoTitle helpId="volume-total">Formulation et controles</InfoTitle>
            </h3>
            <div className="metricGrid smallMetrics">
              <Metric label="Prediction courante" value={`${predictions.recommendedValue.toFixed(2)} MPa`} helpId="predicted-strength" />
              <Metric label="Volume" value={`${computed.totalVolume.toFixed(4)} m3`} helpId="volume-total" />
              <Metric label="Liant" value={`${computed.liant.toFixed(2)} kg`} helpId="wl" />
              <Metric label="W/C" value={computed.wc.toFixed(3)} helpId="wc" />
              <Metric label="W/L" value={computed.wl.toFixed(3)} helpId="wl" />
              <Metric label="G/L" value={computed.gl.toFixed(3)} helpId="gl" />
            </div>
            <div className="miniTable">
              {snapshot.map((item) => (
                <div key={item.slot}>
                  <span>{item.materialName}</span>
                  <strong>{draft.masses[item.slot].toFixed(2)} kg</strong>
                </div>
              ))}
            </div>
            <WarningList title="Avertissements scientifiques" warnings={validationWarnings} />
          </article>
        </aside>
      </div>
    </section>
  );
}

function TextField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label>
      <span>{label}</span>
      <input value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function DateField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label>
      <span>{label}</span>
      <input type="date" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function NumberField({
  label,
  value,
  helpId,
  onChange,
  onTextChange,
}: {
  label: string;
  value?: number;
  helpId?: string;
  onChange?: (value: number | undefined) => void;
  onTextChange?: (value: string) => void;
}) {
  return (
    <label>
      <span>
        {label} {helpId && <InfoButton helpId={helpId} />}
      </span>
      <input
        type="number"
        step="0.01"
        value={value ?? ""}
        onChange={(event) => {
          onTextChange?.(event.target.value);
          onChange?.(event.target.value === "" ? undefined : Number(event.target.value));
        }}
      />
    </label>
  );
}

function EnumField<T extends string>({
  label,
  value,
  options,
  helpId,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly T[];
  helpId?: string;
  onChange: (value: T) => void;
}) {
  return (
    <label>
      <span>
        {label} {helpId && <InfoButton helpId={helpId} />}
      </span>
      <select value={value} onChange={(event) => onChange(event.target.value as T)}>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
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

