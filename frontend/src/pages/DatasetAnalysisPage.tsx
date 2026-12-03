import { useRef, useState } from "react";
import { AlertTriangle, Check, Database, FileCheck2, FileStack, FolderUp, RotateCcw, ScanLine, Trash2, UploadCloud } from "lucide-react";
import { ErrorMessage, LoadingState } from "../components/Status";
import type { ApiStatusState } from "../hooks/useApiStatus";
import type { DatasetAnalysisState } from "../hooks/useDatasetAnalysis";

interface DatasetAnalysisPageProps {
  analysis: DatasetAnalysisState;
  apiStatus: ApiStatusState;
}

export function DatasetAnalysisPage({ analysis, apiStatus }: DatasetAnalysisPageProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const acceptFile = (files: FileList | null) => {
    if (files?.[0]) analysis.selectFile(files[0]);
  };

  const workflowSteps = [
    { label: "Upload", detail: "One HDF5 dataset", icon: UploadCloud, complete: analysis.file?.status === "ready" },
    { label: "Validate", detail: "Shape + data integrity", icon: FileCheck2, complete: Boolean(analysis.result) },
    { label: "Prepare", detail: "Four channels", icon: Database, complete: Boolean(analysis.result) },
    { label: "Predict", detail: "Actual checkpoint", icon: ScanLine, complete: Boolean(analysis.prediction) },
  ];

  return (
    <div className="analysis-page page-enter">
      <section className="analysis-intro">
        <div className="analysis-intro__icon"><FileStack size={20} /></div>
        <div>
          <span className="eyebrow">SINGLE-DATASET INPUT</span>
          <h2>Upload one HDF5 MRI dataset</h2>
          <p>The file must contain four modalities in one image dataset. A single ordinary MRI image is insufficient.</p>
        </div>
        <span className="required-count"><strong>{analysis.file?.status === "ready" ? 1 : 0}</strong><span>of 1 ready</span></span>
      </section>

      <section className="workflow-progress" aria-label="Dataset preparation workflow">
        <div className="workflow-progress__heading"><span className="eyebrow">ANALYSIS WORKFLOW</span><strong>{analysis.result ? "Dataset prepared" : analysis.isPreparing ? "Preparing dataset" : "Upload HDF5 data"}</strong></div>
        <ol>
          {workflowSteps.map(({ label, detail, complete }, index) => (
            <li key={label} className={complete ? "is-complete" : ""}>
              <span className="workflow-step__number">{complete ? <Check size={14} /> : `0${index + 1}`}</span>
              <span className="workflow-step__copy"><strong>{label}</strong><small>{detail}</small></span>
            </li>
          ))}
        </ol>
      </section>

      {apiStatus.online === false && (
        <div className="backend-notice backend-notice--offline" role="status">
          <AlertTriangle size={18} />
          <p><strong>API offline.</strong> File validation can continue, but backend dataset preparation is unavailable until the API is reachable.</p>
        </div>
      )}

      <div className="dataset-upload-section">
        <input
          ref={inputRef}
          className="sr-only"
          type="file"
          accept=".h5,application/x-hdf5"
          disabled={analysis.isPreparing}
          aria-label="Choose BraTS-style HDF5 MRI dataset"
          onChange={(event) => { acceptFile(event.currentTarget.files); event.currentTarget.value = ""; }}
        />
        {!analysis.file ? (
          <button
            type="button"
            className={`dataset-dropzone ${dragging ? "is-dragging" : ""}`}
            disabled={analysis.isPreparing}
            onClick={() => inputRef.current?.click()}
            onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => { event.preventDefault(); setDragging(false); acceptFile(event.dataTransfer.files); }}
          >
            <span className="dataset-dropzone__icon"><FolderUp size={25} /></span>
            <strong>Drop one .h5 MRI dataset</strong>
            <span>or browse for a BraTS-style HDF5 file</span>
            <small>Four modalities · image dataset · mask key optional · up to 10 MB</small>
          </button>
        ) : (
          <div className="dataset-selected">
            <span className="dataset-selected__icon"><Database size={22} /></span>
            <div className="dataset-selected__meta">
              <span className={analysis.file.status === "ready" ? "is-ready" : "is-error"}>{analysis.file.status === "ready" ? "Valid HDF5 file selected" : "Needs attention"}</span>
              <strong title={analysis.file.file.name}>{analysis.file.file.name}</strong>
              <small>{(analysis.file.file.size / 1024 / 1024).toFixed(2)} MB · HDF5 (.h5)</small>
              {analysis.file.error && <span className="dataset-selected__error">{analysis.file.error}</span>}
            </div>
            <div className="dataset-selected__actions">
              <button type="button" className="icon-button" onClick={() => inputRef.current?.click()} disabled={analysis.isPreparing} aria-label="Replace dataset file" title="Replace dataset"><FolderUp size={15} /></button>
              <button type="button" className="icon-button" onClick={analysis.removeFile} disabled={analysis.isPreparing} aria-label="Remove dataset file" title="Remove dataset"><Trash2 size={15} /></button>
            </div>
          </div>
        )}
      </div>

      {analysis.error && <ErrorMessage title="HDF5 workflow could not be completed" message={analysis.error} />}
      {(analysis.isPreparing || analysis.isPredicting) && <LoadingState progress={analysis.uploadProgress} />}

      {analysis.result && (
        <section className="analysis-success dataset-prepared" role="status">
          <Check size={18} />
          <div>
            <strong>Dataset prepared successfully</strong>
            <span>Shape: {analysis.result.input_shape.join(" × ")} · Channel order: FLAIR, T1, T1ce, T2 · Mask ignored</span>
          </div>
        </section>
      )}

      <div className="analysis-actions">
        <div className="analysis-actions__hint"><AlertTriangle size={15} /><span>Real prediction remains unavailable until the trained checkpoint and preprocessing contract are verified.</span></div>
        <div className="analysis-actions__buttons">
          {analysis.file && <button className="button button--secondary" type="button" onClick={analysis.reset}><RotateCcw size={14} /> Reset</button>}
          <button className="button button--secondary" type="button" disabled={!analysis.file || analysis.file.status !== "ready" || analysis.isPreparing || analysis.isPredicting} onClick={() => void analysis.prepare()}>
            {analysis.isPreparing ? "Preparing…" : "Prepare only"}
          </button>
          <button className="button button--primary" type="button" disabled={!analysis.file || analysis.file.status !== "ready" || analysis.isPreparing || analysis.isPredicting} onClick={() => void analysis.predict()}>
            {analysis.isPredicting ? "Running inference…" : "Run inference"}
          </button>
        </div>
      </div>

      <section className="dataset-format-note" aria-label="HDF5 dataset requirements">
        <Database size={18} />
        <div><strong>Required HDF5 structure</strong><p>The <code>image</code> key must contain a numeric dataset shaped <code>(240, 240, 4)</code> or <code>(4, 240, 240)</code>. Channel positions are FLAIR, T1, T1ce, T2. An optional <code>mask</code> key is used only for sample-level ground-truth comparison.</p></div>
      </section>

      {analysis.prediction && (
        <section className="dataset-prediction" aria-label="HDF5 model prediction">
          <div className="segmentation-comparison-grid">
            <figure><img src={analysis.prediction.images.original} alt="Original FLAIR input" /><figcaption>Original MRI input</figcaption></figure>
            {analysis.prediction.images.groundTruth && <figure><img src={analysis.prediction.images.groundTruth} alt="Ground-truth tumor mask" /><figcaption>Ground-truth mask</figcaption></figure>}
            <figure><img src={analysis.prediction.images.mask} alt="Actual predicted tumor mask" /><figcaption>Actual predicted mask</figcaption></figure>
            <figure><img src={analysis.prediction.images.overlay} alt="Prediction overlay" /><figcaption>Prediction overlay</figcaption></figure>
          </div>
          <div className="result-metrics">
            <article><span>Tumor pixels</span><strong>{analysis.prediction.tumor_pixel_count.toLocaleString()}</strong><small>Actual model prediction</small></article>
            {analysis.prediction.ground_truth_available && analysis.prediction.sample_dice !== null && analysis.prediction.sample_dice !== undefined && <article><span>Sample Dice</span><strong>{analysis.prediction.sample_dice.toFixed(4)}</strong><small>Uploaded sample only</small></article>}
            {analysis.prediction.ground_truth_available && analysis.prediction.sample_iou !== null && analysis.prediction.sample_iou !== undefined && <article><span>Sample IoU</span><strong>{analysis.prediction.sample_iou.toFixed(4)}</strong><small>Uploaded sample only</small></article>}
            <article><span>Inference time</span><strong>{analysis.prediction.inference_duration_ms.toFixed(1)} ms</strong><small>Model execution</small></article>
          </div>
          {!analysis.prediction.ground_truth_available && <p className="result-footnote">Ground-truth comparison is unavailable because this HDF5 file has no valid mask dataset.</p>}
        </section>
      )}

      {!analysis.result && !analysis.prediction && (
        <section className="results-empty" aria-label="No model prediction">
          <div className="results-empty__mark"><ScanLine size={21} /></div>
          <div><span className="eyebrow">PREDICTION OUTPUT</span><h2>No model result yet</h2><p>Dataset preparation does not generate or simulate a tumor mask.</p></div>
          <span className="results-empty__status">Model gate active</span>
        </section>
      )}
    </div>
  );
}
