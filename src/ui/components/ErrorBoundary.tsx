import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { useI18n } from "../../i18n/i18n";

interface BoundaryProps {
  children: ReactNode;
  title: string;
  text: string;
  reloadLabel: string;
}

interface BoundaryState {
  error: Error | null;
}

class ErrorBoundaryCore extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("React error boundary caught an error", error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="errorBoundary">
        <section className="panel">
          <AlertTriangle size={32} />
          <h1>{this.props.title}</h1>
          <p>{this.props.text}</p>
          <pre>{this.state.error.message}</pre>
          <button className="primaryButton" type="button" onClick={() => window.location.reload()}>
            {this.props.reloadLabel}
          </button>
        </section>
      </main>
    );
  }
}

export default function ErrorBoundary({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  return (
    <ErrorBoundaryCore title={t("error.title")} text={t("error.text")} reloadLabel={t("error.reload")}>
      {children}
    </ErrorBoundaryCore>
  );
}
