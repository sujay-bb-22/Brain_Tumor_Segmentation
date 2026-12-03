import {
  AlertCircle,
  CheckCircle2,
  CircleHelp,
  Cpu,
  LoaderCircle,
  Wifi,
  WifiOff,
} from "lucide-react";
import type { HealthResponse } from "../types/api";

interface APIStatusProps {
  online: boolean | null;
  health: HealthResponse | null;
  compact?: boolean;
}

export function APIStatus({ online, health, compact = false }: APIStatusProps) {
  const modelReady = health?.model_status === "ready";
  const apiLabel = online === null ? "Checking API" : online ? "API online" : "API offline";
  const modelLabel = health === null ? "Model status unknown" : modelReady ? "Model loaded" : "Model unavailable";

  return (
    <div className={`api-status ${compact ? "api-status--compact" : ""}`} aria-live="polite">
      <span className={`api-status__item ${online ? "is-online" : online === false ? "is-offline" : "is-checking"}`}>
        {online === null ? <LoaderCircle size={14} className="icon-spin" /> : online ? <Wifi size={14} /> : <WifiOff size={14} />}
        <span>{apiLabel}</span>
      </span>
      <span className={`api-status__item ${modelReady ? "is-online" : health === null ? "is-checking" : "is-muted"}`}>
        {modelReady ? <CheckCircle2 size={14} /> : health === null ? <LoaderCircle size={14} className="icon-spin" /> : <AlertCircle size={14} />}
        <span>{modelLabel}</span>
      </span>
    </div>
  );
}

interface ErrorMessageProps {
  title?: string;
  message: string;
  onDismiss?: () => void;
}

export function ErrorMessage({ title = "Request not completed", message, onDismiss }: ErrorMessageProps) {
  return (
    <div className="error-message" role="alert">
      <AlertCircle size={18} aria-hidden="true" />
      <div>
        <strong>{title}</strong>
        <p>{message}</p>
      </div>
      {onDismiss && (
        <button className="icon-button error-message__close" type="button" onClick={onDismiss} aria-label="Dismiss error">
          <span aria-hidden="true">×</span>
        </button>
      )}
    </div>
  );
}

interface LoadingStateProps {
  progress: number | null;
}

export function LoadingState({ progress }: LoadingStateProps) {
  return (
    <div className="loading-state" role="status" aria-live="polite">
      <div className="loading-state__icon"><LoaderCircle size={19} className="icon-spin" /></div>
      <div className="loading-state__copy">
        <strong>{progress === 100 ? "Processing MRI slices" : "Uploading four modalities"}</strong>
        <span>{progress === null ? "Sending files to the segmentation API" : `${progress}% uploaded · waiting for model response`}</span>
        <div className="progress-track" aria-label={progress === null ? "Upload progress unavailable" : `Upload ${progress}% complete`}>
          {progress !== null && <span style={{ width: `${progress}%` }} />}
        </div>
      </div>
      <span className="loading-state__note">No local prediction is generated</span>
    </div>
  );
}

export function Disclaimer() {
  return (
    <aside className="disclaimer" role="note">
      <CircleHelp size={17} aria-hidden="true" />
      <p>
        This application is an academic research prototype for educational purposes. It is not a clinically validated diagnostic tool and must not be used for medical decision-making.
      </p>
    </aside>
  );
}

interface ModelInfoProps {
  health?: HealthResponse | null;
}

export function ModelInfo({ health }: ModelInfoProps) {
  const info = [
    ["Architecture", "U-Net", <Cpu size={15} key="architecture" />],
    ["Dataset", "BraTS 2020", null],
    ["Task", "Binary segmentation", null],
    ["Input", "4 × 240 × 240", null],
    ["Channels", "FLAIR · T1 · T1ce · T2", null],
    ["Checkpoint", "Pending verification", null],
  ] as const;

  return (
    <section className="model-info-panel" aria-labelledby="model-info-title">
      <div className="section-heading section-heading--compact">
        <div>
          <span className="eyebrow">MODEL PROFILE</span>
          <h2 id="model-info-title">UNet · BraTS 2020</h2>
        </div>
        <span className={`model-readiness ${health?.model_status === "ready" ? "is-ready" : "is-pending"}`}>
          {health?.model_status === "ready" ? "Verified and loaded" : "Inference gated"}
        </span>
      </div>
      <dl className="model-info-grid">
        {info.map(([label, value, icon]) => (
          <div className="model-info-row" key={label}>
            <dt>{icon}{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="model-info-note">
        The checkpoint has not been provided or verified in this workspace. Architecture and training compatibility must be established before live inference.
      </p>
    </section>
  );
}

export function MetricCard({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <article className={`metric-card metric-card--${accent}`}>
      <span className="metric-card__label">{label}</span>
      <strong className="metric-card__value">{value}</strong>
      <span className="metric-card__context">Test dataset</span>
    </article>
  );
}
