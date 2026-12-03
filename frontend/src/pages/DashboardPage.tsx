import { ArrowRight, Brain, CircleDot, Database, Layers3, ScanLine, ShieldCheck } from "lucide-react";
import type { HealthResponse } from "../types/api";
import type { ViewId } from "../components/Layout";
import { MetricCard } from "../components/Status";

interface DashboardProps {
  health: HealthResponse | null;
  online: boolean | null;
  onNavigate: (view: ViewId) => void;
}

const metrics = [
  { label: "Pixel Dice", value: "88.58%", accent: "cyan" },
  { label: "IoU", value: "79.50%", accent: "blue" },
  { label: "Precision", value: "88.22%", accent: "coral" },
  { label: "Recall", value: "88.94%", accent: "mint" },
  { label: "Specificity", value: "99.87%", accent: "amber" },
];

export function Dashboard({ health, online, onNavigate }: DashboardProps) {
  return (
    <div className="dashboard-page page-enter">
      <section className="overview-hero">
        <div className="overview-hero__copy">
          <span className="eyebrow"><span className="eyebrow-dot" /> PROJECT OVERVIEW</span>
          <h2>Four sequences.<br /><span>One focused view.</span></h2>
          <p>Binary brain-tumor segmentation research using aligned multi-modal MRI slices and a U-Net model.</p>
          <button className="button button--primary" type="button" onClick={() => onNavigate("analysis")}>
            <ScanLine size={16} /> Open MRI analysis <ArrowRight size={15} />
          </button>
        </div>
        <div className="overview-visual" aria-label="Conceptual model workflow: four modalities into a U-Net and a binary mask">
          <span className="workflow-caption">MODEL WORKFLOW · CONCEPTUAL</span>
          <div className="workflow-diagram">
            <div className="workflow-inputs" aria-label="Input modalities">
              <span>FLAIR</span><span>T1</span><span>T1ce</span><span>T2</span>
            </div>
            <ArrowRight className="workflow-arrow" size={17} />
            <div className="workflow-model"><Brain size={23} /><strong>U-Net</strong><small>4 channels</small></div>
            <ArrowRight className="workflow-arrow" size={17} />
            <div className="workflow-output"><Layers3 size={22} /><strong>Binary<br />mask</strong></div>
          </div>
          <span className="workflow-footnote">240 × 240 · single aligned slice</span>
        </div>
      </section>

      <section className="dashboard-facts" aria-label="Project summary">
        <div className="dashboard-fact"><span className="dashboard-fact__icon"><Brain size={17} /></span><div><span>Architecture</span><strong>U-Net</strong></div></div>
        <div className="dashboard-fact"><span className="dashboard-fact__icon dashboard-fact__icon--blue"><Database size={17} /></span><div><span>Dataset</span><strong>BraTS 2020</strong></div></div>
        <div className="dashboard-fact"><span className="dashboard-fact__icon dashboard-fact__icon--amber"><CircleDot size={17} /></span><div><span>Task</span><strong>Binary segmentation</strong></div></div>
        <div className="dashboard-fact"><span className="dashboard-fact__icon dashboard-fact__icon--mint"><ShieldCheck size={17} /></span><div><span>Inference</span><strong>{health?.model_status === "ready" ? "Model ready" : online === false ? "API offline" : "Model gated"}</strong></div></div>
      </section>

      <section className="metrics-section" aria-labelledby="metrics-title">
        <div className="section-heading">
          <div><span className="eyebrow">EVALUATION SUMMARY</span><h2 id="metrics-title">Test-set performance</h2></div>
          <span className="dataset-tag"><Database size={13} /> TEST DATASET METRICS</span>
        </div>
        <div className="metric-grid">
          {metrics.map((metric) => <MetricCard key={metric.label} {...metric} />)}
        </div>
        <p className="metrics-disclaimer">Reported project test-dataset metrics only. These values do not describe an individual uploaded patient and have not been independently reproduced in this application.</p>
      </section>

      <section className="modalities-strip" aria-label="Input modalities">
        <div><span className="eyebrow">MODEL INPUT</span><strong>Four aligned modalities</strong><small>Same patient · same MRI slice · spatially registered</small></div>
        <div className="modality-chips"><span>FLAIR</span><span>T1</span><span>T1ce</span><span>T2</span></div>
        <span className="dimension-label">4 × 240 × 240</span>
      </section>
    </div>
  );
}
