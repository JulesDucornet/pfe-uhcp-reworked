import React from "react";
import ReactDOM from "react-dom/client";
import App from "./ui/App";
import { HelpProvider } from "./ui/helpContext";
import { I18nProvider } from "./i18n/i18n";
import ErrorBoundary from "./ui/components/ErrorBoundary";
import "./styles/global.css";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <I18nProvider>
      <ErrorBoundary>
        <HelpProvider>
          <App />
        </HelpProvider>
      </ErrorBoundary>
    </I18nProvider>
  </React.StrictMode>,
);
