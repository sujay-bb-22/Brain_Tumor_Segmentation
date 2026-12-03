import { useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  FileImage,
  FilePlus2,
  LoaderCircle,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import type { Modality, UploadedModality } from "../types/analysis";

const modalityDetails: Record<Modality, { fullName: string; sequence: string; accent: string }> = {
  FLAIR: { fullName: "Fluid-attenuated inversion recovery", sequence: "FLAIR SEQUENCE", accent: "cyan" },
  T1: { fullName: "T1-weighted", sequence: "T1 SEQUENCE", accent: "blue" },
  T1ce: { fullName: "T1 contrast-enhanced", sequence: "T1CE SEQUENCE", accent: "coral" },
  T2: { fullName: "T2-weighted", sequence: "T2 SEQUENCE", accent: "mint" },
};

interface ImagePreviewProps {
  modality: Modality;
  entry: UploadedModality | null;
}

export function ImagePreview({ modality, entry }: ImagePreviewProps) {
  const [unavailable, setUnavailable] = useState(false);
  if (!entry || !entry.previewUrl || entry.previewUnavailable || unavailable) {
    return (
      <div className="image-preview image-preview--empty" aria-label={`${modality} preview unavailable`}>
        <FileImage size={25} strokeWidth={1.4} />
        <span>{entry ? "Preview not available in this browser" : "Preview appears here"}</span>
      </div>
    );
  }
  return (
    <div className="image-preview">
      <img src={entry.previewUrl} alt={`${modality} MRI slice preview`} onError={() => setUnavailable(true)} />
      <span className="image-preview__label">{modality} · MRI SLICE</span>
    </div>
  );
}

interface FileDropzoneProps {
  modality: Modality;
  entry: UploadedModality | null;
  onFile: (modality: Modality, file: File | null) => void;
  onRemove: (modality: Modality) => void;
  disabled?: boolean;
}

export function FileDropzone({ modality, entry, onFile, onRemove, disabled = false }: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const details = modalityDetails[modality];

  const acceptFirstFile = (fileList: FileList | null) => {
    if (fileList?.[0]) onFile(modality, fileList[0]);
  };

  return (
    <div className={`dropzone ${dragging ? "is-dragging" : ""} ${entry?.status === "error" ? "has-error" : ""}`}>
      <input
        ref={inputRef}
        className="sr-only"
        type="file"
        accept=".png,.jpg,.jpeg,.bmp,.tif,.tiff,image/png,image/jpeg,image/bmp,image/tiff"
        disabled={disabled}
        aria-label={`Choose ${modality} MRI image`}
        onChange={(event) => {
          acceptFirstFile(event.currentTarget.files);
          event.currentTarget.value = "";
        }}
      />
      {!entry ? (
        <button
          className="dropzone__empty"
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => { event.preventDefault(); setDragging(false); acceptFirstFile(event.dataTransfer.files); }}
          aria-label={`Drop or select the ${modality} MRI image`}
        >
          <span className={`dropzone__icon dropzone__icon--${details.accent}`}><Upload size={18} /></span>
          <span className="dropzone__prompt"><strong>Drop {modality} image</strong><small>or browse files</small></span>
          <span className="dropzone__formats">PNG · JPG · BMP · TIFF</span>
        </button>
      ) : (
        <div className="dropzone__filled">
          <ImagePreview modality={modality} entry={entry} key={entry.id} />
          <div className="file-meta">
            <span className={`file-meta__status ${entry.status === "ready" ? "is-ready" : entry.status === "error" ? "is-error" : "is-checking"}`}>
              {entry.status === "ready" ? <Check size={12} /> : entry.status === "error" ? <AlertTriangle size={12} /> : <LoaderCircle size={12} className="icon-spin" />}
              {entry.status === "ready" ? "Ready" : entry.status === "error" ? "Needs attention" : "Validating"}
            </span>
            <strong title={entry.file.name}>{entry.file.name}</strong>
            <small>
              {entry.width && entry.height ? `${entry.width} × ${entry.height} px · ` : ""}
              {(entry.file.size / (1024 * 1024)).toFixed(2)} MB
            </small>
            {entry.error && <span className="file-meta__error">{entry.error}</span>}
          </div>
          <div className="file-actions">
            <button type="button" className="icon-button" onClick={() => inputRef.current?.click()} disabled={disabled} aria-label={`Replace ${modality} image`} title="Replace image">
              <RefreshCw size={15} />
            </button>
            <button type="button" className="icon-button" onClick={() => onRemove(modality)} disabled={disabled} aria-label={`Remove ${modality} image`} title="Remove image">
              <Trash2 size={15} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

interface ModalityUploadCardProps extends FileDropzoneProps {
  number: string;
}

export function ModalityUploadCard(props: ModalityUploadCardProps) {
  const details = modalityDetails[props.modality];
  return (
    <article className={`modality-card modality-card--${details.accent}`}>
      <header className="modality-card__header">
        <div className="modality-card__title">
          <span className={`modality-index modality-index--${details.accent}`}>{props.number}</span>
          <div><h3>{props.modality}</h3><span>{details.sequence}</span></div>
        </div>
        <span className="modality-card__fullname">{details.fullName}</span>
      </header>
      <FileDropzone {...props} />
    </article>
  );
}

interface AnalyzeButtonProps {
  disabled: boolean;
  loading: boolean;
  progress: number | null;
  onAnalyze: () => void;
}

export function AnalyzeButton({ disabled, loading, progress, onAnalyze }: AnalyzeButtonProps) {
  return (
    <button className="button button--primary analyze-button" type="button" disabled={disabled || loading} onClick={onAnalyze}>
      {loading ? <LoaderCircle size={17} className="icon-spin" /> : <FilePlus2 size={17} />}
      <span>{loading ? progress === 100 ? "Processing…" : "Uploading…" : "Analyze MRI slice"}</span>
    </button>
  );
}
