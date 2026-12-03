import { useRef, useState } from "react";
import { AlertTriangle, Check, Download, FolderUp, RotateCcw, UploadCloud, X } from "lucide-react";
import { ImageComparison } from "../components/ResultsViewer";
import { TumorDetectionResult } from "../components/TumorDetectionResult";
import {
  downloadBatchResultsCsv,
  useBatchAnalysis,
  type BatchSample,
} from "../hooks/useBatchAnalysis";
import { LoadingState } from "../components/Status";

function formatSize(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function sampleStatusLabel(sample: BatchSample): string {
  if (sample.status === "success") return "Success";
  if (sample.status === "failed") return "Failed";
  if (sample.status === "cancelled") return "Cancelled";
  if (sample.status === "processing") return "Processing";
  return "Queued";
}

export function BatchAnalysisPanel() {
  const batch = useBatchAnalysis();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const successfulSamples = batch.samples.filter((sample) => sample.status === "success" && sample.result);
  const selectedSample = successfulSamples.find((sample) => sample.id === batch.selectedSampleId) ?? null;
  const hasPendingSamples = batch.samples.some((sample) => sample.status === "queued");
  const batchFinished = batch.samples.length > 0 && !batch.isProcessing && !hasPendingSamples;
  const tumorDetectedCount = successfulSamples.filter((sample) => (sample.result?.tumor_pixel_count ?? 0) > 0).length;
  const noTumorCount = successfulSamples.length - tumorDetectedCount;
  const totalPredictedPixels = successfulSamples.reduce(
    (total, sample) => total + (sample.result?.tumor_pixel_count ?? 0),
    0,
  );
  const currentIndex = batch.samples.findIndex(
    (sample) => sample.status === "processing" && sample.file.name === batch.currentFileName,
  );

  const addFiles = (fileList: FileList | null) => {
    if (!fileList) return;
    batch.addFiles(Array.from(fileList));
  };

  return (
    <div className="dual-mode-panel batch-analysis-panel" role="tabpanel" aria-label="Batch MRI Analysis">
      <section className="batch-intro">
        <span className="batch-intro__icon"><UploadCloud size={19} /></span>
        <div>
          <span className="eyebrow">SEQUENTIAL HDF5 INFERENCE</span>
          <h2>Batch MRI Analysis</h2>
          <p>Upload BraTS 2020 HDF5 slices. Each sample is sent separately through the existing segmentation API.</p>
        </div>
      </section>

      <input
        ref={inputRef}
        className="sr-only"
        type="file"
        accept=".h5,application/x-hdf5"
        multiple
        disabled={batch.isProcessing}
        aria-label="Choose multiple HDF5 samples"
        onChange={(event) => {
          addFiles(event.currentTarget.files);
          event.currentTarget.value = "";
        }}
      />

      <button
        type="button"
        className={`dataset-dropzone batch-dropzone ${dragging ? "is-dragging" : ""}`}
        disabled={batch.isProcessing}
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          if (!batch.isProcessing) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          addFiles(event.dataTransfer.files);
        }}
      >
        <span className="dataset-dropzone__icon"><FolderUp size={24} /></span>
        <strong>Select or drop multiple .h5 files</strong>
        <span>Only HDF5 samples are accepted for model inference</span>
        <small>Up to 10 MB per sample · processing runs sequentially</small>
      </button>

      {batch.selectionErrors.length > 0 && (
        <div className="batch-selection-errors" role="alert">
          <strong>Some files were not added</strong>
          <ul>{batch.selectionErrors.map((error, index) => <li key={`${index}-${error}`}>{error}</li>)}</ul>
        </div>
      )}

      <section className="batch-queue" aria-label="Selected batch files">
        <div className="batch-section-heading">
          <div><span className="eyebrow">UPLOAD QUEUE</span><strong>{batch.samples.length} selected samples</strong></div>
          <button type="button" className="button button--secondary batch-clear" onClick={batch.clearAll} disabled={batch.samples.length === 0 || batch.isProcessing}>
            <RotateCcw size={14} /> Clear All
          </button>
        </div>
        {batch.samples.length === 0 ? (
          <p className="batch-empty">No HDF5 samples selected.</p>
        ) : (
          <ul className="batch-file-list">
            {batch.samples.map((sample) => (
              <li key={sample.id} className="batch-file-row">
                <div className="batch-file-row__identity">
                  <span className="batch-file-row__icon"><UploadCloud size={16} /></span>
                  <div><strong title={sample.file.name}>{sample.file.name}</strong><small>{formatSize(sample.file.size)}</small></div>
                </div>
                <span className={`batch-status batch-status--${sample.status}`}>{sampleStatusLabel(sample)}</span>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Remove ${sample.file.name}`}
                  title={`Remove ${sample.file.name}`}
                  disabled={batch.isProcessing}
                  onClick={() => batch.removeFile(sample.id)}
                ><X size={15} /></button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {batch.isProcessing && (
        <section className="batch-progress" aria-label="Batch progress" aria-live="polite">
          <div className="batch-progress__topline">
            <strong>{currentIndex >= 0 ? `Processing sample ${currentIndex + 1} of ${batch.samples.length}` : "Preparing batch"}</strong>
            <span>{batch.progressPercentage}%</span>
          </div>
          <div className="batch-progress__track" role="progressbar" aria-label="Batch completion" aria-valuemin={0} aria-valuemax={batch.samples.length} aria-valuenow={batch.completedCount}>
            <span style={{ width: `${batch.progressPercentage}%` }} />
          </div>
          <div className="batch-progress__counts">
            <span>{batch.completedCount} completed of {batch.samples.length}</span>
            <span>{batch.successfulCount} successful</span>
            <span>{batch.failedCount} failed</span>
          </div>
          {batch.currentFileName && <small className="batch-progress__current">Current: {batch.currentFileName}</small>}
          {batch.cancelAfterCurrent && <small className="batch-progress__current">Cancellation requested; the active request will finish before the batch stops.</small>}
        </section>
      )}

      {batch.wasCancelled && <p className="batch-cancelled" role="status">Batch processing stopped after the active request. Completed results were kept.</p>}

      {batch.isProcessing && <LoadingState progress={null} />}

      <div className="analysis-actions batch-actions">
        <div className="analysis-actions__hint"><AlertTriangle size={15} /><span>Each uploaded HDF5 sample is processed independently. Results are experimental segmentation output, not diagnosis.</span></div>
        <div className="analysis-actions__buttons">
          <button
            type="button"
            className="button button--primary"
            disabled={batch.isProcessing || batch.samples.length === 0 || !hasPendingSamples}
            onClick={() => void batch.run()}
          >Run Batch Analysis</button>
          {batch.isProcessing && <button type="button" className="button button--secondary" onClick={batch.cancel}>Cancel after current sample</button>}
          <button type="button" className="button button--secondary" disabled={batch.samples.length === 0 || batch.isProcessing} onClick={() => downloadBatchResultsCsv(batch.samples)}>
            <Download size={14} /> Download Batch Results CSV
          </button>
        </div>
      </div>

      {batchFinished && (
        <section className="batch-summary" aria-label="Batch summary" role="status">
          <div className="batch-section-heading"><div><span className="eyebrow">BATCH SUMMARY</span><strong>Model predictions across uploaded samples</strong></div><Check size={17} /></div>
          <div className="batch-summary__grid">
            <article><span>Total uploaded</span><strong>{batch.samples.length}</strong></article>
            <article><span>Successful</span><strong>{batch.successfulCount}</strong></article>
            <article><span>Failed</span><strong>{batch.failedCount}</strong></article>
            <article><span>Predicted tumor regions</span><strong>{tumorDetectedCount}</strong></article>
            <article><span>No predicted region</span><strong>{noTumorCount}</strong></article>
            <article><span>Predicted tumor pixels total</span><strong>{totalPredictedPixels.toLocaleString()}</strong></article>
          </div>
          <p>Counts summarize model predictions only. Ground-truth metrics, when available, are shown per sample and are not batch-level clinical performance.</p>
        </section>
      )}

      {batch.samples.length > 0 && (
        <section className="batch-results" aria-label="Batch sample results">
          <div className="batch-section-heading"><div><span className="eyebrow">SAMPLE RESULTS</span><strong>One row per uploaded file</strong></div></div>
          <div className="batch-table-wrap">
            <table className="batch-results-table">
              <thead><tr><th>Filename</th><th>Status</th><th>Detection</th><th>Tumor px</th><th>Dice</th><th>IoU</th><th>Precision</th><th>Recall</th><th>Inference</th></tr></thead>
              <tbody>
                {batch.samples.map((sample) => {
                  const result = sample.result;
                  const hasGroundTruth = result?.ground_truth_available === true;
                  const detection = result
                    ? result.tumor_pixel_count > 0 ? "Tumor Region Detected" : "No Tumor Region Detected"
                    : "—";
                  return (
                    <tr key={sample.id} className={sample.id === batch.selectedSampleId ? "is-selected" : ""}>
                      <td><button type="button" className="batch-sample-select" disabled={sample.status !== "success"} onClick={() => batch.selectSample(sample.id)}>{sample.file.name}</button><small>{formatSize(sample.file.size)}</small>{sample.error && <small className="batch-row-error">{sample.error}</small>}</td>
                      <td><span className={`batch-status batch-status--${sample.status}`}>{sampleStatusLabel(sample)}</span></td>
                      <td>{detection}</td>
                      <td>{result ? result.tumor_pixel_count.toLocaleString() : "—"}</td>
                      <td>{hasGroundTruth ? result.sample_dice?.toFixed(4) : "—"}</td>
                      <td>{hasGroundTruth ? result.sample_iou?.toFixed(4) : "—"}</td>
                      <td>{hasGroundTruth ? result.sample_precision?.toFixed(4) : "—"}</td>
                      <td>{hasGroundTruth ? result.sample_recall?.toFixed(4) : "—"}</td>
                      <td>{result ? `${result.inference_duration_ms.toFixed(1)} ms` : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {selectedSample?.result && (
        <section className="batch-selected-result" aria-label={`Visual results for ${selectedSample.file.name}`}>
          <div className="batch-section-heading"><div><span className="eyebrow">SELECTED SAMPLE</span><strong>{selectedSample.file.name}</strong></div></div>
          <TumorDetectionResult predictedTumorPixels={selectedSample.result.tumor_pixel_count} />
          <ImageComparison result={selectedSample.result} />
          <div className="result-metrics batch-selected-result__metrics">
            <article><span>Predicted tumor pixels</span><strong>{selectedSample.result.tumor_pixel_count.toLocaleString()}</strong><small>Predicted mask only</small></article>
            {selectedSample.result.ground_truth_available && selectedSample.result.sample_dice != null && <article><span>Sample Dice</span><strong>{selectedSample.result.sample_dice.toFixed(4)}</strong><small>Uploaded sample only</small></article>}
            {selectedSample.result.ground_truth_available && selectedSample.result.sample_iou != null && <article><span>Sample IoU</span><strong>{selectedSample.result.sample_iou.toFixed(4)}</strong><small>Uploaded sample only</small></article>}
            {selectedSample.result.ground_truth_available && selectedSample.result.sample_precision != null && <article><span>Sample precision</span><strong>{selectedSample.result.sample_precision.toFixed(4)}</strong><small>Uploaded sample only</small></article>}
            {selectedSample.result.ground_truth_available && selectedSample.result.sample_recall != null && <article><span>Sample recall</span><strong>{selectedSample.result.sample_recall.toFixed(4)}</strong><small>Uploaded sample only</small></article>}
            <article><span>Inference time</span><strong>{selectedSample.result.inference_duration_ms.toFixed(1)} ms</strong><small>Model execution</small></article>
          </div>
          {!selectedSample.result.ground_truth_available && <p className="result-footnote">Ground-truth metrics are unavailable for this sample.</p>}
        </section>
      )}
    </div>
  );
}
