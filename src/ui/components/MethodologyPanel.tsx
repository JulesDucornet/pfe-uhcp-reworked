import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { baseAppData } from "../../data/baseDataset";
import { helpEntries, HelpEntryBody } from "../helpContext";
import type { HelpTheme } from "../../data/helpContent";
import InfoButton from "./InfoButton";

const themeLabels: Record<HelpTheme, string> = {
  formulation: "Formulation",
  materiaux: "Materiaux",
  ratios: "Ratios",
  "beton frais": "Beton frais",
  "essais mecaniques": "Essais mecaniques",
  modeles: "Modeles de prediction",
  graphiques: "Graphiques",
  "limites scientifiques": "Limites scientifiques",
  pages: "Pages",
};

export default function MethodologyPanel() {
  const [query, setQuery] = useState("");
  const [theme, setTheme] = useState<"all" | HelpTheme>("all");
  const [selectedId, setSelectedId] = useState(helpEntries[0]?.id ?? "");

  const themes = useMemo(() => Array.from(new Set(helpEntries.map((entry) => entry.theme))), []);
  const filtered = useMemo(() => {
    const normalizedQuery = normalize(query);
    return helpEntries.filter((entry) => {
      const themeMatches = theme === "all" || entry.theme === theme;
      const text = [
        entry.title,
        entry.summary,
        entry.definition,
        entry.role,
        entry.impact,
        entry.interpretation,
        entry.limits,
        entry.protocol ?? "",
      ].join(" ");
      return themeMatches && (!normalizedQuery || normalize(text).includes(normalizedQuery));
    });
  }, [query, theme]);

  const selected = helpEntries.find((entry) => entry.id === selectedId) ?? filtered[0] ?? helpEntries[0];

  return (
    <section className="sectionStack">
      <div className="pageHeader">
        <div>
          <p className="eyebrow">Transparence scientifique</p>
          <h2>
            Methodologie & protocoles <InfoButton helpId="page-methodology" />
          </h2>
          <p>
            Une documentation interne relie les variables, les mesures beton frais, les graphiques et les limites du
            moteur. Les modeles de reference restent figes; seul le moteur adaptatif local exploite directement les
            essais utilisateur actifs.
          </p>
        </div>
      </div>

      <article className="panel prose">
        <h3>Synthese du fonctionnement</h3>
        <p>
          Liant = Ciment + Filler + Cendre volante + additions marquees comme liant. Granulats/Liant = (Sable +
          Gravillons) / Liant. Eau/Ciment = Eau / Ciment. Eau/Liant = Eau / Liant. Volume total = somme des masses
          divisees par les densites des materiaux selectionnes.
        </p>
        <p>
          Les {baseAppData.datasetRows.length} formulations initiales sont conservees comme reference. Les essais
          utilisateur actifs enrichissent le KNN adaptatif local et les graphiques, sans ecraser la base initiale.
        </p>
      </article>

      <div className="methodologyLayout">
        <aside className="panel">
          <h3>Rechercher une notion</h3>
          <label className="searchBox">
            <Search size={17} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="W/C, slump, residus..." />
          </label>
          <label>
            <span>Theme</span>
            <select value={theme} onChange={(event) => setTheme(event.target.value as "all" | HelpTheme)}>
              <option value="all">Tous les themes</option>
              {themes.map((item) => (
                <option key={item} value={item}>
                  {themeLabels[item]}
                </option>
              ))}
            </select>
          </label>
          <div className="methodList">
            {filtered.map((entry) => (
              <button
                key={entry.id}
                className={entry.id === selected?.id ? "methodItem active" : "methodItem"}
                type="button"
                onClick={() => setSelectedId(entry.id)}
              >
                <span>{themeLabels[entry.theme]}</span>
                <strong>{entry.title}</strong>
              </button>
            ))}
            {filtered.length === 0 && <div className="emptyState">Aucune notion ne correspond a la recherche.</div>}
          </div>
        </aside>

        <article className="panel">
          {selected ? (
            <>
              <div className="subsectionHeader">
                <div>
                  <p className="eyebrow">{themeLabels[selected.theme]}</p>
                  <h3>{selected.title}</h3>
                </div>
              </div>
              <HelpEntryBody entry={selected} />
            </>
          ) : (
            <div className="emptyState">Selectionner une notion.</div>
          )}
        </article>
      </div>
    </section>
  );
}

function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}
