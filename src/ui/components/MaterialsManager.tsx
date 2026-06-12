import { Edit3, EyeOff, PackagePlus, Save, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { formulationSlots } from "../../data/materials";
import type { LocalDatabaseState, MaterialCategory, MaterialDefinition } from "../../data/types";
import {
  addOrUpdateMaterial,
  makeId,
  removeUserMaterial,
  toggleBuiltinMaterial,
} from "../../storage/localDatabase";
import InfoButton from "./InfoButton";

const categories: MaterialCategory[] = [
  "Ciments",
  "Fillers",
  "Cendres volantes",
  "Sables",
  "Gravillons",
  "Eau",
  "Superplastifiants",
  "Fibres métalliques",
  "Fibres organiques",
  "Additions / adjuvants",
  "Autres matériaux",
];

interface Props {
  database: LocalDatabaseState;
  materials: MaterialDefinition[];
  onDatabaseChange: (updater: (state: LocalDatabaseState) => LocalDatabaseState) => void;
}

const blankMaterial = (): MaterialDefinition => ({
  id: makeId("mat"),
  name: "",
  category: "Ciments",
  slot: "ciment",
  density: 3100,
  role: "",
  unit: "kg/m³",
  addedAt: new Date().toISOString(),
  active: true,
  builtin: false,
  countsAsBinder: true,
});

export default function MaterialsManager({ database, materials, onDatabaseChange }: Props) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | MaterialCategory>("all");
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const [sort, setSort] = useState<"name" | "density" | "category" | "addedAt">("name");
  const [densityMin, setDensityMin] = useState("");
  const [densityMax, setDensityMax] = useState("");
  const [modulusMin, setModulusMin] = useState("");
  const [editing, setEditing] = useState<MaterialDefinition>(() => blankMaterial());

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const dMin = Number(densityMin) || -Infinity;
    const dMax = Number(densityMax) || Infinity;
    const mMin = Number(modulusMin) || -Infinity;
    return [...materials]
      .filter((material) => {
        if (q && !`${material.name} ${material.category} ${material.role} ${material.classType ?? ""}`.toLowerCase().includes(q)) {
          return false;
        }
        if (category !== "all" && material.category !== category) return false;
        if (status === "active" && !material.active) return false;
        if (status === "inactive" && material.active) return false;
        if (material.density < dMin || material.density > dMax) return false;
        if ((material.modulus ?? 0) < mMin) return false;
        return true;
      })
      .sort((a, b) => {
        if (sort === "density") return a.density - b.density;
        if (sort === "category") return a.category.localeCompare(b.category);
        if (sort === "addedAt") return b.addedAt.localeCompare(a.addedAt);
        return a.name.localeCompare(b.name);
      });
  }, [materials, query, category, status, sort, densityMin, densityMax, modulusMin]);

  const saveMaterial = () => {
    if (!editing.name.trim()) return;
    const categorySlot = formulationSlots.find((item) => item.category === editing.category)?.slot ?? editing.slot;
    const material = {
      ...editing,
      slot: categorySlot,
      density: Math.max(1, Number(editing.density) || 1),
      modulus: editing.modulus ? Number(editing.modulus) : undefined,
      dosageMin: editing.dosageMin ? Number(editing.dosageMin) : undefined,
      dosageMax: editing.dosageMax ? Number(editing.dosageMax) : undefined,
      builtin: false,
      addedAt: editing.addedAt || new Date().toISOString(),
    };
    onDatabaseChange((state) => addOrUpdateMaterial(state, material));
    setEditing(blankMaterial());
  };

  const toggleActive = (material: MaterialDefinition) => {
    if (material.builtin) {
      onDatabaseChange((state) => toggleBuiltinMaterial(state, material.id, !material.active));
    } else {
      onDatabaseChange((state) => addOrUpdateMaterial(state, { ...material, active: !material.active }));
    }
  };

  return (
    <section className="sectionStack">
      <div className="pageHeader">
        <div>
          <p className="eyebrow">Catalogue local</p>
          <h2>
            Base de matériaux <InfoButton helpId="page-materials" />
          </h2>
          <p>{materials.length} matériaux disponibles, dont {database.materials.length} ajoutes localement.</p>
        </div>
      </div>

      <div className="twoColumn wideLeft">
        <article className="panel">
          <h3>
            Recherche et filtres <InfoButton helpId="page-materials" />
          </h3>
          <div className="filtersGrid">
            <label>
              <span>Recherche</span>
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nom, role, classe" />
            </label>
            <label>
              <span>Categorie</span>
              <select value={category} onChange={(event) => setCategory(event.target.value as typeof category)}>
                <option value="all">Toutes</option>
                {categories.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Statut</span>
              <select value={status} onChange={(event) => setStatus(event.target.value as typeof status)}>
                <option value="all">Tous</option>
                <option value="active">Actifs</option>
                <option value="inactive">Inactifs</option>
              </select>
            </label>
            <label>
              <span>Tri</span>
              <select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}>
                <option value="name">Nom</option>
                <option value="density">Densite</option>
                <option value="category">Categorie</option>
                <option value="addedAt">Date d'ajout</option>
              </select>
            </label>
            <label>
              <span>Densite min</span>
              <input value={densityMin} onChange={(event) => setDensityMin(event.target.value)} type="number" />
            </label>
            <label>
              <span>Densite max</span>
              <input value={densityMax} onChange={(event) => setDensityMax(event.target.value)} type="number" />
            </label>
            <label>
              <span>Module min</span>
              <input value={modulusMin} onChange={(event) => setModulusMin(event.target.value)} type="number" />
            </label>
          </div>

          <div className="materialList">
            {filtered.map((material) => (
              <article className={`materialItem ${material.active ? "" : "inactive"}`} key={material.id}>
                <div>
                  <h4>{material.name}</h4>
                  <p>
                    {material.category} - {material.density} kg/m³ - {material.role || "Role non renseigne"}
                  </p>
                  <small>
                    {material.classType ? `${material.classType} - ` : ""}
                    {material.granulometry ? `${material.granulometry} - ` : ""}
                    {material.builtin ? "Catalogue initial" : "Ajout utilisateur"}
                  </small>
                </div>
                <div className="itemActions">
                  {!material.builtin && (
                    <button onClick={() => setEditing(material)} type="button" title="Modifier">
                      <Edit3 size={16} />
                    </button>
                  )}
                  <button onClick={() => toggleActive(material)} type="button" title="Activer ou desactiver">
                    <EyeOff size={16} />
                  </button>
                  {!material.builtin && (
                    <button
                      onClick={() => onDatabaseChange((state) => removeUserMaterial(state, material.id))}
                      type="button"
                      title="Supprimer"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </article>

        <aside className="panel">
          <h3>{editing.name ? "Modifier" : "Ajouter"} un materiau</h3>
          <div className="stackedForm">
            <label>
              <span>Nom</span>
              <input value={editing.name} onChange={(event) => setEditing({ ...editing, name: event.target.value })} />
            </label>
            <label>
              <span>Categorie</span>
              <select
                value={editing.category}
                onChange={(event) =>
                  setEditing({ ...editing, category: event.target.value as MaterialCategory })
                }
              >
                {categories.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Densité kg/m³</span>
              <input
                type="number"
                value={editing.density}
                onChange={(event) => setEditing({ ...editing, density: Number(event.target.value) })}
              />
            </label>
            <label>
              <span>Role</span>
              <input value={editing.role} onChange={(event) => setEditing({ ...editing, role: event.target.value })} />
            </label>
            <label>
              <span>Module</span>
              <input
                type="number"
                value={editing.modulus ?? ""}
                onChange={(event) => setEditing({ ...editing, modulus: Number(event.target.value) || undefined })}
              />
            </label>
            <label>
              <span>Granulometrie</span>
              <input
                value={editing.granulometry ?? ""}
                onChange={(event) => setEditing({ ...editing, granulometry: event.target.value })}
              />
            </label>
            <label>
              <span>Classe / type</span>
              <input
                value={editing.classType ?? ""}
                onChange={(event) => setEditing({ ...editing, classType: event.target.value })}
              />
            </label>
            <label>
              <span>Notes</span>
              <textarea value={editing.notes ?? ""} onChange={(event) => setEditing({ ...editing, notes: event.target.value })} />
            </label>
            <label className="checkboxLine">
              <input
                type="checkbox"
                checked={Boolean(editing.countsAsBinder)}
                onChange={(event) => setEditing({ ...editing, countsAsBinder: event.target.checked })}
              />
              <span>Compter dans le liant</span>
            </label>
            <label className="checkboxLine">
              <input
                type="checkbox"
                checked={editing.active}
                onChange={(event) => setEditing({ ...editing, active: event.target.checked })}
              />
              <span>Actif</span>
            </label>
            <div className="buttonRow">
              <button className="primaryButton" onClick={saveMaterial} type="button">
                <Save size={18} />
                Enregistrer
              </button>
              <button onClick={() => setEditing(blankMaterial())} type="button">
                <PackagePlus size={18} />
                Nouveau
              </button>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
