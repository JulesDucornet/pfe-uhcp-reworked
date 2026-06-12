import { EyeOff, Trash2 } from "lucide-react";
import { baseAppData } from "../../data/baseDataset";
import type { LocalDatabaseState, UserExperiment } from "../../data/types";
import { deleteExperiment, updateExperiment } from "../../storage/localDatabase";
import InfoButton from "./InfoButton";

interface Props {
  database: LocalDatabaseState;
  onDatabaseChange: (updater: (state: LocalDatabaseState) => LocalDatabaseState) => void;
}

export default function DataPanel({ database, onDatabaseChange }: Props) {
  return (
    <section className="sectionStack">
      <div className="pageHeader">
        <div>
          <p className="eyebrow">Dataset fusionne</p>
          <h2>
            Donnees et historique experimental <InfoButton helpId="page-data" />
          </h2>
          <p>
            {baseAppData.datasetRows.length} lignes initiales + {database.experiments.length} essai(s) utilisateur.
          </p>
        </div>
      </div>

      <article className="panel">
        <h3>Essais utilisateur</h3>
        <div className="compactTable">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Source</th>
                <th>Age</th>
                <th>Slump</th>
                <th>Predite</th>
                <th>Reelle</th>
                <th>Erreur</th>
                <th>Volume</th>
                <th>W/C</th>
                <th>Actif</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {database.experiments.map((experiment) => (
                <tr key={experiment.id}>
                  <td>{new Date(experiment.createdAt).toLocaleDateString("fr-FR")}</td>
                  <td>{experiment.source}</td>
                  <td>{experiment.identification?.ageLabel ?? "-"}</td>
                  <td>{experiment.freshConcrete?.slumpMm == null ? "-" : `${experiment.freshConcrete.slumpMm} mm`}</td>
                  <td>{experiment.predictedStrength.toFixed(2)}</td>
                  <td>{experiment.measuredStrength.toFixed(2)}</td>
                  <td>{experiment.mechanical?.absoluteError == null ? "-" : experiment.mechanical.absoluteError.toFixed(2)}</td>
                  <td>{experiment.computed.totalVolume.toFixed(4)}</td>
                  <td>{experiment.computed.wc.toFixed(3)}</td>
                  <td>{experiment.active ? "oui" : "non"}</td>
                  <td>
                    <button
                      onClick={() => toggleExperiment(experiment, onDatabaseChange)}
                      type="button"
                      title="Activer/desactiver"
                    >
                      <EyeOff size={15} />
                    </button>
                    <button
                      onClick={() => onDatabaseChange((state) => deleteExperiment(state, experiment.id))}
                      type="button"
                      title="Supprimer"
                    >
                      <Trash2 size={15} />
                    </button>
                  </td>
                </tr>
              ))}
              {database.experiments.length === 0 && (
                <tr>
                  <td colSpan={11}>Aucun essai utilisateur.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </article>

      <article className="panel">
        <h3>Base initiale preservee</h3>
        <div className="compactTable datasetTable">
          <table>
            <thead>
              <tr>
                <th>#</th>
                {baseAppData.featureCols.map((feature) => (
                  <th key={feature}>{feature}</th>
                ))}
                <th>{baseAppData.targetCol}</th>
              </tr>
            </thead>
            <tbody>
              {baseAppData.datasetRows.map((row) => (
                <tr key={row.index}>
                  <td>{row.index}</td>
                  {baseAppData.featureCols.map((feature) => (
                    <td key={feature}>{Number(row[feature as keyof typeof row]).toFixed(feature.includes("/") ? 3 : 2)}</td>
                  ))}
                  <td>{row["fc (MPa)"].toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </section>
  );
}

function toggleExperiment(
  experiment: UserExperiment,
  onDatabaseChange: (updater: (state: LocalDatabaseState) => LocalDatabaseState) => void,
) {
  onDatabaseChange((state) => updateExperiment(state, { ...experiment, active: !experiment.active }));
}
