import { Download, RotateCcw, Upload } from "lucide-react";
import { useRef, useState } from "react";
import type { LocalDatabaseState } from "../../data/types";
import {
  createJsonExport,
  downloadText,
  exportFormulationsCsv,
  exportMaterialsCsv,
  importUserDataFile,
} from "../../storage/exportImport";
import { resetLocalDatabase } from "../../storage/localDatabase";
import InfoButton from "./InfoButton";

interface Props {
  database: LocalDatabaseState;
  onDatabaseReplace: (database: LocalDatabaseState) => void;
}

export default function ExportImportPanel({ database, onDatabaseReplace }: Props) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [resetText, setResetText] = useState("");
  const [message, setMessage] = useState("");

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const isJson = file.name.toLowerCase().endsWith(".json");
      if (isJson && database.experiments.length + database.materials.length + database.simulations.length > 0) {
        const confirmed = window.confirm(
          "L'import JSON remplace la base utilisateur locale actuelle. Exportez vos donnees avant de continuer si necessaire. Continuer ?",
        );
        if (!confirmed) {
          setMessage("Import annule.");
          return;
        }
      }
      const result = await importUserDataFile(file, database);
      onDatabaseReplace(result.database);
      setMessage(result.message);
      if (fileRef.current) fileRef.current.value = "";
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Import impossible.");
    }
  };

  const reset = () => {
    if (resetText !== "REINITIALISER") {
      setMessage("Confirmation incorrecte.");
      return;
    }
    onDatabaseReplace(resetLocalDatabase());
    setResetText("");
    setMessage("Donnees utilisateur reinitialisees.");
  };

  return (
    <section className="sectionStack">
      <div className="pageHeader">
        <div>
          <p className="eyebrow">Portabilite locale</p>
          <h2>
            Export / Import <InfoButton helpId="export-import" />
          </h2>
          <p>Les donnees personnelles restent dans le navigateur tant qu'elles ne sont pas exportees.</p>
        </div>
      </div>

      <div className="twoColumn">
        <article className="panel">
          <h3>Exporter</h3>
          <div className="actionGrid">
            <button
              onClick={() =>
                downloadText(
                  `pfe-uhcp-donnees-${new Date().toISOString().slice(0, 10)}.json`,
                  createJsonExport(database),
                  "application/json;charset=utf-8",
                )
              }
              type="button"
            >
              <Download size={18} />
              Base utilisateur JSON
            </button>
            <button
              onClick={() =>
                downloadText(
                  `pfe-uhcp-formulations-${new Date().toISOString().slice(0, 10)}.csv`,
                  exportFormulationsCsv(database.experiments),
                  "text/csv;charset=utf-8",
                )
              }
              type="button"
            >
              <Download size={18} />
              Formulations CSV
            </button>
            <button
              onClick={() =>
                downloadText(
                  `pfe-uhcp-materiaux-${new Date().toISOString().slice(0, 10)}.csv`,
                  exportMaterialsCsv(database),
                  "text/csv;charset=utf-8",
                )
              }
              type="button"
            >
              <Download size={18} />
              Materiaux CSV
            </button>
          </div>
        </article>

        <article className="panel">
          <h3>Importer / reinitialiser</h3>
          <div className="stackedForm">
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json,.csv,.xlsx,.xls"
              onChange={(event) => importFile(event.target.files?.[0])}
            />
            <button onClick={() => fileRef.current?.click()} type="button">
              <Upload size={18} />
              Importer JSON / CSV / Excel
            </button>
            <p>
              Les fichiers Excel peuvent contenir les feuilles <strong>Materials</strong> et <strong>User_Experiments</strong>.
              Les imports CSV sont lus comme des essais utilisateur.
            </p>
            <label>
              <span>Confirmation reset</span>
              <input value={resetText} onChange={(event) => setResetText(event.target.value)} placeholder="REINITIALISER" />
            </label>
            <button className="dangerButton" onClick={reset} type="button">
              <RotateCcw size={18} />
              Reinitialiser les donnees utilisateur
            </button>
            {message && <div className="statusOk">{message}</div>}
          </div>
        </article>
      </div>
    </section>
  );
}
