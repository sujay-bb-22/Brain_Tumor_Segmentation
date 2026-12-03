import { Activity, CheckCircle2, CircleAlert, Cpu, Database, Gauge, Layers3 } from "lucide-react";
import type { HealthResponse } from "../types/api";
import { ModelInfo } from "../components/Status";

export function ModelPage({ health, online }: { health: HealthResponse | null; online: boolean | null }) {
  return (
    <div className="model-page page-enter">
      <section className="model-hero">
        <div className="model-hero__glyph"><Cpu size={27} strokeWidth={1.5} /></div>
        <div><span className="eyebrow">MODEL CARD</span><h2>U-Net for binary segmentation</h2><p>Four-channel MRI slice input · BraTS 2020 research project</p></div>
        <span className={`model-readiness ${health?.model_status === "ready" ? "is-ready" : "is-pending"}`}>
          {health?.model_status === "ready" ? <CheckCircle2 size={14} /> : <CircleAlert size={14} />}
          {health?.model_status === "ready" ? "Model loaded" : "Inference unavailable"}
        </span>
      </section>

      <div className="model-detail-grid">
        <ModelInfo health={health} />
        <section className="readiness-panel" aria-labelledby="readiness-title">
          <div className="section-heading section-heading--compact">
            <div><span className="eyebrow">LIVE READINESS</span><h2 id="readiness-title">Backend checks</h2></div>
            <Activity size={17} className="readiness-panel__activity" />
          </div>
          <dl className="readiness-list">
            <div><dt>API connection</dt><dd className={online ? "is-good" : "is-bad"}>{online === null ? "Checking" : online ? "Online" : "Offline"}</dd></div>
            <div><dt>Checkpoint file</dt><dd className={health?.checkpoint_available ? "is-good" : "is-bad"}>{health?.checkpoint_available ? "Available" : "Not found"}</dd></div>
            <div><dt>Architecture</dt><dd className={health?.architecture_compatibility_status === "verified" ? "is-good" : "is-pending"}>{health?.architecture_compatibility_status ?? "Unknown"}</dd></div>
            <div><dt>Strict weight load</dt><dd className={health?.strict_load_succeeded ? "is-good" : "is-pending"}>{health?.strict_load_succeeded ? "Passed" : "Not passed"}</dd></div>
            <div><dt>Device</dt><dd>{health?.device ?? "—"}</dd></div>
          </dl>
          {health?.error && <p className="readiness-detail"><CircleAlert size={14} />{health.error}</p>}
          {!health?.error && !health?.model_status && <p className="readiness-detail"><CircleAlert size={14} />Waiting for the backend health response.</p>}
        </section>
      </div>

      <section className="model-contract" aria-labelledby="contract-title">
        <div className="section-heading section-heading--compact"><div><span className="eyebrow">INPUT CONTRACT</span><h2 id="contract-title">One patient. One slice. Four sequences.</h2></div></div>
        <div className="contract-grid">
          <article><span><Layers3 size={17} /></span><strong>FLAIR → T1 → T1ce → T2</strong><small>Channel order expected by the project API</small></article>
          <article><span><Database size={17} /></span><strong>240 × 240 pixels</strong><small>Single two-dimensional slice per modality</small></article>
          <article><span><Gauge size={17} /></span><strong>Checkpoint pending</strong><small>No verified model weights are loaded</small></article>
        </div>
      </section>

      <section className="compatibility-note" role="note">
        <CircleAlert size={17} />
        <p><strong>Compatibility is not yet established.</strong> The workspace currently contains a provisional U-Net reference, not the trained checkpoint or its Colab source. Inference must remain disabled until architecture, modality preprocessing, output activation, and threshold are verified against the training pipeline.</p>
      </section>
    </div>
  );
}
