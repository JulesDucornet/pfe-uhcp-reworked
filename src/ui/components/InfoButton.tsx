import { Info } from "lucide-react";
import type { ReactNode } from "react";
import { useHelp } from "../helpContext";
import { useI18n } from "../../i18n/i18n";

export default function InfoButton({ helpId, label }: { helpId: string; label?: string }) {
  const { openHelp } = useHelp();
  const { t } = useI18n();
  return (
    <button className="infoButton" type="button" onClick={() => openHelp(helpId)} title={label ?? t("info.title")}>
      <Info size={14} />
    </button>
  );
}

export function InfoTitle({ children, helpId }: { children: ReactNode; helpId: string }) {
  return (
    <span className="infoTitle">
      {children}
      <InfoButton helpId={helpId} />
    </span>
  );
}
