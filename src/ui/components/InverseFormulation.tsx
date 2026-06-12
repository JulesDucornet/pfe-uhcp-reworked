import { Search, Wand2 } from "lucide-react";
import { useMemo, useState } from "react";
import type { FormulationDraft, MaterialDefinition } from "../../data/types";
import { generateInverseProposals } from "../../models/inverseFormulationEngine";
import type { AdaptivePoint } from "../../models/predictionEngine";
import { formulationSlots, slotLabel } from "../../data/materials";
import { WarningList } from "./DirectFormulation";
import InfoButton from "./InfoButton";

interface Props {
  selectedMaterials: FormulationDraft["selectedMaterials"];
  materials: MaterialDefinition[];
  adaptivePoints: AdaptivePoint[];
  onApplyDraft: (draft: FormulationDraft) => void;
}

export default function InverseFormulation({ selectedMaterials, materials, adaptivePoints, onApplyDraft }: Props) {
  const [target, setTarget] = useState(120);
  const proposals = useMemo(
    () => generateInverseProposals(target, selectedMaterials, materials, adaptivePoints),
    [target, selectedMaterials, materials, adaptivePoints],
  );

  return (
    <section className="sectionStack">
      <div className="pageHeader">
        <div>
          <p className="eyebrow">Moteur algorithmique local</p>
          <h2>
            Formulation inverse <InfoButton helpId="page-inverse" />
          </h2>
          <p>La proposition combine proximite dataset, generation locale de candidats, contraintes de volume et prediction.</p>
        </div>
        <label className="targetInput">
          <Search size={18} />
          <span>
            Resistance cible <InfoButton helpId="predicted-strength" />
          </span>
          <input type="number" min="30" max="180" value={target} onChange={(event) => setTarget(Number(event.target.value))} />
          <strong>MPa</strong>
        </label>
      </div>

      <div className="proposalGrid">
        {proposals.map((proposal) => (
          <article className="proposalCard" key={proposal.id}>
            <div className="proposalHead">
              <div>
                <h3>{proposal.title}</h3>
                <p>{proposal.strategy}</p>
              </div>
              <span className="confidence">{proposal.confidence.toFixed(0)}%</span>
            </div>
            <div className="proposalStats">
              <Metric label="Resistance" value={`${proposal.predictions.recommendedValue.toFixed(2)} MPa`} helpId="predicted-strength" />
              <Metric label="Ecart" value={`${proposal.delta >= 0 ? "+" : ""}${proposal.delta.toFixed(2)} MPa`} helpId="absolute-error" />
              <Metric label="Volume" value={`${proposal.computed.totalVolume.toFixed(4)} m3`} helpId="volume-total" />
              <Metric label="W/C" value={proposal.computed.wc.toFixed(3)} helpId="wc" />
              <Metric label="W/L" value={proposal.computed.wl.toFixed(3)} helpId="wl" />
              <Metric label="G/L" value={proposal.computed.gl.toFixed(3)} helpId="gl" />
            </div>
            <div className="miniTable">
              {formulationSlots
                .filter(({ slot }) => proposal.formulation.masses[slot] > 0)
                .map(({ slot }) => (
                  <div key={slot}>
                    <span>{slotLabel(slot)}</span>
                    <strong>{proposal.formulation.masses[slot].toFixed(2)} kg</strong>
                  </div>
                ))}
            </div>
            <WarningList title="Limites" warnings={proposal.warnings} />
            <button className="primaryButton" onClick={() => onApplyDraft(proposal.formulation)} type="button">
              <Wand2 size={18} />
              Utiliser cette formulation
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}

function Metric({ label, value, helpId }: { label: string; value: string; helpId?: string }) {
  return (
    <div>
      <span>
        {label} {helpId && <InfoButton helpId={helpId} />}
      </span>
      <strong>{value}</strong>
    </div>
  );
}
