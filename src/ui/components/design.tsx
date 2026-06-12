import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

type Tone = "neutral" | "success" | "warning" | "danger" | "info";

export function Button({
  children,
  icon: Icon,
  variant = "secondary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  icon?: LucideIcon;
  variant?: "primary" | "secondary" | "ghost" | "danger";
}) {
  const variantClass =
    variant === "primary"
      ? "primaryButton"
      : variant === "danger"
        ? "dangerButton"
        : variant === "ghost"
          ? "ghostButton"
          : "secondaryButton";
  return (
    <button className={`${variantClass} ${className}`.trim()} type="button" {...props}>
      {Icon && <Icon size={18} />}
      {children}
    </button>
  );
}

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <article className={`panel ${className}`.trim()}>{children}</article>;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="pageHeader">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="headerActions">{actions}</div>}
    </div>
  );
}

export function SectionHeader({
  title,
  description,
  aside,
}: {
  title: ReactNode;
  description?: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className="subsectionHeader">
      <div>
        <h3>{title}</h3>
        {description && <p>{description}</p>}
      </div>
      {aside}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  tone = "neutral",
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  tone?: Tone;
}) {
  return (
    <article className={`metricCard statCard tone-${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      {hint && <small>{hint}</small>}
    </article>
  );
}

export function ActionCard({
  title,
  description,
  icon: Icon,
  onClick,
  primary = false,
}: {
  title: ReactNode;
  description: ReactNode;
  icon: LucideIcon;
  onClick: () => void;
  primary?: boolean;
}) {
  return (
    <button className={`actionCard ${primary ? "primary" : ""}`} onClick={onClick} type="button">
      <span className="actionIcon">
        <Icon size={20} />
      </span>
      <span>
        <strong>{title}</strong>
        <small>{description}</small>
      </span>
    </button>
  );
}

export function StatusBadge({ children, tone = "neutral" }: { children: ReactNode; tone?: Tone }) {
  return <span className={`statusBadge tone-${tone}`}>{children}</span>;
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="emptyState rich">
      <strong>{title}</strong>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}

export function Alert({
  children,
  tone = "info",
}: {
  children: ReactNode;
  tone?: Tone;
}) {
  return <div className={`alertBox tone-${tone}`}>{children}</div>;
}
