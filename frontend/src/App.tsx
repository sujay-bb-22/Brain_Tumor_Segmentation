import { useState } from "react";
import { AppLayout, type ViewId } from "./components/Layout";
import { Disclaimer } from "./components/Status";
import { useDatasetAnalysis } from "./hooks/useDatasetAnalysis";
import { useSingleImageAnalysis } from "./hooks/useSingleImageAnalysis";
import { useApiStatus } from "./hooks/useApiStatus";
import { DualInputPage } from "./pages/DualInputPage";
import { Dashboard } from "./pages/DashboardPage";
import { ModelPage } from "./pages/ModelPage";

export default function App() {
  const [activeView, setActiveView] = useState<ViewId>("dashboard");
  const apiStatus = useApiStatus();
  const datasetAnalysis = useDatasetAnalysis();
  const singleImageAnalysis = useSingleImageAnalysis();

  return (
    <AppLayout
      activeView={activeView}
      onNavigate={setActiveView}
      health={apiStatus.health}
      online={apiStatus.online}
    >
      {activeView === "dashboard" && (
        <Dashboard health={apiStatus.health} online={apiStatus.online} onNavigate={setActiveView} />
      )}
      {activeView === "analysis" && <DualInputPage dataset={datasetAnalysis} singleImage={singleImageAnalysis} apiStatus={apiStatus} />}
      {activeView === "model" && <ModelPage health={apiStatus.health} online={apiStatus.online} />}
      <Disclaimer />
    </AppLayout>
  );
}
