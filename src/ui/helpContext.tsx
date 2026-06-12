import { createContext, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { X } from "lucide-react";
import { helpById, helpEntries, type HelpEntry } from "../data/helpContent";
import { useI18n } from "../i18n/i18n";

interface HelpContextValue {
  openHelp: (id: string) => void;
}

const HelpContext = createContext<HelpContextValue>({ openHelp: () => undefined });

export function useHelp() {
  return useContext(HelpContext);
}

export function HelpProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [selected, setSelected] = useState<HelpEntry | null>(null);
  const value = useMemo(() => ({ openHelp: (id: string) => setSelected(helpById[id] ?? null) }), []);

  return (
    <HelpContext.Provider value={value}>
      {children}
      {selected && (
        <aside className="methodologyDrawer" role="dialog" aria-label={selected.title}>
          <div className="drawerHeader">
            <div>
              <span className="eyebrow">{selected.theme}</span>
              <h2>{selected.title}</h2>
            </div>
            <button type="button" onClick={() => setSelected(null)} aria-label={t("common.close")}>
              <X size={18} />
            </button>
          </div>
          <HelpEntryBody entry={selected} />
        </aside>
      )}
      {selected && <button className="drawerBackdrop" aria-label={t("help.close")} onClick={() => setSelected(null)} />}
    </HelpContext.Provider>
  );
}

export function HelpEntryBody({ entry }: { entry: HelpEntry }) {
  const { t } = useI18n();
  return (
    <div className="helpEntryBody">
      <p className="summaryText">{entry.summary}</p>
      <HelpBlock title={t("help.definition")} text={entry.definition} />
      <HelpBlock title={t("help.role")} text={entry.role} />
      <HelpBlock title={t("help.impact")} text={entry.impact} />
      <HelpBlock title={t("help.links")} text={entry.links} />
      <HelpBlock title={t("help.interpretation")} text={entry.interpretation} />
      <HelpBlock title={t("help.limits")} text={entry.limits} />
      {entry.protocol && <HelpBlock title={t("help.protocol")} text={entry.protocol} />}
      <HelpBlock title={t("help.example")} text={entry.example} />
    </div>
  );
}

function HelpBlock({ title, text }: { title: string; text: string }) {
  return (
    <section>
      <h3>{title}</h3>
      <p>{text}</p>
    </section>
  );
}

export { helpEntries };
