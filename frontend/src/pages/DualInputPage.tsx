import { useRef, useState } from "react";
import { AlertTriangle, Check, Database, Download, Files, FolderUp, Image as ImageIcon, RotateCcw, Trash2, UploadCloud } from "lucide-react";
import { BatchAnalysisPanel } from "./BatchAnalysisPanel";
import { ErrorMessage, LoadingState } from "../components/Status";
import { TumorDetectionResult } from "../components/TumorDetectionResult";
import type { ApiStatusState } from "../hooks/useApiStatus";
import type { DatasetAnalysisState } from "../hooks/useDatasetAnalysis";
import type { SingleImageAnalysisState } from "../hooks/useSingleImageAnalysis";

interface DualInputPageProps {
  dataset: DatasetAnalysisState;
  singleImage: SingleImageAnalysisState;
  apiStatus: ApiStatusState;
}

export function DualInputPage({ dataset, singleImage, apiStatus }: DualInputPageProps) {
  const [mode, setMode] = useState<"dataset" | "image" | "batch">("dataset");
  const datasetInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [datasetDragging, setDatasetDragging] = useState(false);
  const [imageDragging, setImageDragging] = useState(false);

  return (
    <div className="analysis-page page-enter">
      <section className="analysis-intro">
        <div className="analysis-intro__icon"><FolderUp size={20} /></div>
        <div>
          <span className="eyebrow">DUAL INPUT WORKFLOW</span>
          <h2>Choose an MRI input mode</h2>
          <p>Select a four-modality BraTS HDF5 dataset or process one JPEG/PNG image for preview only.</p>
        </div>
      </section>

      <div className="input-mode-tabs input-mode-tabs--batch" role="tablist" aria-label="MRI input mode">
        <button type="button" role="tab" aria-selected={mode === "dataset"} onClick={() => setMode("dataset")} className={mode === "dataset" ? "is-active" : ""}>
          <Database size={17} /><span><strong>Multi-Modal MRI Dataset</strong><small>Four-modality HDF5 for real segmentation</small></span>
        </button>
        <button type="button" role="tab" aria-selected={mode === "image"} onClick={() => setMode("image")} className={mode === "image" ? "is-active" : ""}>
          <ImageIcon size={17} /><span><strong>Single MRI Image</strong><small>JPEG/JPG/PNG preprocessing and preview</small></span>
        </button>
        <button type="button" role="tab" aria-selected={mode === "batch"} onClick={() => setMode("batch")} className={mode === "batch" ? "is-active" : ""}>
          <Files size={17} /><span><strong>Batch MRI Analysis</strong><small>Multiple HDF5 samples, sequential inference</small></span>
        </button>
      </div>

      {apiStatus.online === false && (
        <div className="backend-notice backend-notice--offline" role="status">
          <AlertTriangle size={18} /><p><strong>API offline.</strong> Browser file validation remains available, but backend processing requires a reachable API.</p>
        </div>
      )}

      {mode === "batch" ? (
        <BatchAnalysisPanel />
      ) : mode === "dataset" ? (
        <div className="dual-mode-panel" role="tabpanel">
          <section className="workflow-progress" aria-label="HDF5 inference workflow">
            <div className="workflow-progress__heading"><span className="eyebrow">BRATS 2020 INFERENCE</span><strong>{dataset.prediction ? "Inference complete" : dataset.isPredicting ? "Running inference" : "HDF5 model workflow"}</strong></div>
            <ol>
              {[{label:"Upload",detail:"One HDF5 file",complete:Boolean(dataset.file?.status === "ready")},{label:"Validate",detail:"Shape and data",complete:Boolean(dataset.result)},{label:"Prepare",detail:"Four channels",complete:Boolean(dataset.result)},{label:"Predict",detail:"Actual checkpoint",complete:Boolean(dataset.prediction)}].map((step,index) => (
                <li key={step.label} className={step.complete ? "is-complete" : ""}><span className="workflow-step__number">{step.complete ? <Check size={14} /> : `0${index + 1}`}</span><span className="workflow-step__copy"><strong>{step.label}</strong><small>{step.detail}</small></span></li>
              ))}
            </ol>
          </section>

          <input ref={datasetInputRef} className="sr-only" type="file" accept=".h5,application/x-hdf5" disabled={dataset.isPreparing || dataset.isPredicting} aria-label="Choose BraTS HDF5 dataset" onChange={(event) => { if(event.currentTarget.files?.[0]) dataset.selectFile(event.currentTarget.files[0]); event.currentTarget.value=""; }} />
          {!dataset.file ? (
            <button type="button" className={`dataset-dropzone ${datasetDragging ? "is-dragging" : ""}`} disabled={dataset.isPreparing} onClick={() => datasetInputRef.current?.click()} onDragOver={(event) => {event.preventDefault(); setDatasetDragging(true);}} onDragLeave={() => setDatasetDragging(false)} onDrop={(event) => {event.preventDefault(); setDatasetDragging(false); if(event.dataTransfer.files?.[0]) dataset.selectFile(event.dataTransfer.files[0]);}}>
              <span className="dataset-dropzone__icon"><UploadCloud size={25} /></span><strong>Drop one .h5 MRI dataset</strong><span>or browse for a BraTS-style HDF5 file</span><small>FLAIR · T1 · T1ce · T2 · mask key optional · up to 10 MB</small>
            </button>
          ) : (
            <div className="dataset-selected"><span className="dataset-selected__icon"><Database size={22} /></span><div className="dataset-selected__meta"><span className={dataset.file.status === "ready" ? "is-ready" : "is-error"}>{dataset.file.status === "ready" ? "Valid HDF5 file selected" : "Needs attention"}</span><strong title={dataset.file.file.name}>{dataset.file.file.name}</strong><small>{(dataset.file.file.size / 1024 / 1024).toFixed(2)} MB · HDF5 (.h5)</small>{dataset.file.error && <span className="dataset-selected__error">{dataset.file.error}</span>}</div><div className="dataset-selected__actions"><button type="button" className="icon-button" onClick={() => datasetInputRef.current?.click()} disabled={dataset.isPreparing} aria-label="Replace HDF5 dataset"><FolderUp size={15}/></button><button type="button" className="icon-button" onClick={dataset.removeFile} disabled={dataset.isPreparing} aria-label="Remove HDF5 dataset"><Trash2 size={15}/></button></div></div>
          )}

          {dataset.error && <ErrorMessage title="HDF5 workflow could not be completed" message={dataset.error} />}
          {(dataset.isPreparing || dataset.isPredicting) && <LoadingState progress={dataset.uploadProgress} />}
          {dataset.result && <section className="analysis-success dataset-prepared" role="status"><Check size={18}/><div><strong>Dataset validation successful</strong><span>Shape {dataset.result.input_shape.join(" × ")} · FLAIR, T1, T1ce, T2 · Mask ignored during preparation</span></div></section>}
          {dataset.prediction && <TumorDetectionResult predictedTumorPixels={dataset.prediction.tumor_pixel_count} />}
          {dataset.prediction && <section className="dataset-prediction" aria-label="HDF5 model prediction"><div className="segmentation-comparison-grid"><figure><img src={dataset.prediction.images.original} alt="Original FLAIR input"/><figcaption>Original MRI input</figcaption></figure>{dataset.prediction.images.groundTruth && <figure><img src={dataset.prediction.images.groundTruth} alt="Ground-truth tumor mask"/><figcaption>Ground-truth mask</figcaption></figure>}<figure><img src={dataset.prediction.images.mask} alt="Actual predicted tumor mask"/><figcaption>Actual predicted mask</figcaption></figure><figure><img src={dataset.prediction.images.overlay} alt="Prediction overlay"/><figcaption>Prediction overlay</figcaption></figure></div><div className="result-metrics"><article><span>Tumor pixels</span><strong>{dataset.prediction.tumor_pixel_count.toLocaleString()}</strong><small>Actual model prediction</small></article>{dataset.prediction.ground_truth_available && dataset.prediction.sample_dice != null && <article><span>Sample Dice</span><strong>{dataset.prediction.sample_dice.toFixed(4)}</strong><small>Uploaded sample only</small></article>}{dataset.prediction.ground_truth_available && dataset.prediction.sample_iou != null && <article><span>Sample IoU</span><strong>{dataset.prediction.sample_iou.toFixed(4)}</strong><small>Uploaded sample only</small></article>}{dataset.prediction.ground_truth_available && dataset.prediction.sample_precision != null && <article><span>Sample precision</span><strong>{dataset.prediction.sample_precision.toFixed(4)}</strong><small>Uploaded sample only</small></article>}{dataset.prediction.ground_truth_available && dataset.prediction.sample_recall != null && <article><span>Sample recall</span><strong>{dataset.prediction.sample_recall.toFixed(4)}</strong><small>Uploaded sample only</small></article>}<article><span>Inference time</span><strong>{dataset.prediction.inference_duration_ms.toFixed(1)} ms</strong><small>Model execution</small></article></div>{!dataset.prediction.ground_truth_available && <p className="result-footnote">Ground-truth comparison is unavailable because this HDF5 file has no valid mask dataset.</p>}</section>}
          <div className="analysis-actions"><div className="analysis-actions__hint"><AlertTriangle size={15}/><span>Run inference only for a genuine four-channel HDF5 MRI slice; do not interpret output as diagnosis.</span></div><div className="analysis-actions__buttons">{dataset.file && <button className="button button--secondary" type="button" onClick={dataset.reset}><RotateCcw size={14}/>Reset</button>}<button className="button button--secondary" type="button" disabled={!dataset.file || dataset.file.status !== "ready" || dataset.isPreparing || dataset.isPredicting} onClick={() => void dataset.prepare()}>{dataset.isPreparing ? "Preparing…" : "Prepare only"}</button><button className="button button--primary" type="button" disabled={!dataset.file || dataset.file.status !== "ready" || dataset.isPreparing || dataset.isPredicting} onClick={() => void dataset.predict()}>{dataset.isPredicting ? "Running inference…" : "Run inference"}</button></div></div>
          <section className="dataset-format-note"><Database size={18}/><div><strong>Compatible mode requirement</strong><p>The HDF5 <code>image</code> dataset must contain four channels. Channel order is FLAIR, T1, T1ce, T2. An optional mask is used only for sample-level ground-truth comparison.</p></div></section>
        </div>
      ) : (
        <div className="dual-mode-panel" role="tabpanel">
          <section className="mode-warning"><AlertTriangle size={17}/><div><strong>Preprocessing and preview only</strong><span>A single JPEG/JPG/PNG image cannot validly produce a segmentation from the existing four-channel model.</span></div></section>
          <input ref={imageInputRef} className="sr-only" type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" disabled={singleImage.isProcessing || singleImage.isConverting} aria-label="Choose single MRI image" onChange={(event) => {if(event.currentTarget.files?.[0]) singleImage.selectFile(event.currentTarget.files[0]); event.currentTarget.value="";}} />
          {!singleImage.file ? (
            <button type="button" className={`dataset-dropzone ${imageDragging ? "is-dragging" : ""}`} disabled={singleImage.isProcessing || singleImage.isConverting} onClick={() => imageInputRef.current?.click()} onDragOver={(event) => {event.preventDefault(); setImageDragging(true);}} onDragLeave={() => setImageDragging(false)} onDrop={(event) => {event.preventDefault(); setImageDragging(false); if(event.dataTransfer.files?.[0]) singleImage.selectFile(event.dataTransfer.files[0]);}}><span className="dataset-dropzone__icon"><ImageIcon size={25}/></span><strong>Drop one JPG, JPEG, or PNG</strong><span>or browse for a single MRI image</span><small>Processed to 240 × 240 for preview · up to 10 MB</small></button>
          ) : (
            <div className="single-image-layout"><div className="dataset-selected"><span className="dataset-selected__icon"><ImageIcon size={22}/></span><div className="dataset-selected__meta"><span className={singleImage.file.status === "ready" ? "is-ready" : "is-error"}>{singleImage.file.status === "ready" ? "Image ready for preprocessing" : singleImage.file.status === "checking" ? "Validating image" : "Needs attention"}</span><strong title={singleImage.file.file.name}>{singleImage.file.file.name}</strong><small>{singleImage.file.width && singleImage.file.height ? `${singleImage.file.width} × ${singleImage.file.height} px · ` : ""}{(singleImage.file.file.size / 1024 / 1024).toFixed(2)} MB</small>{singleImage.file.error && <span className="dataset-selected__error">{singleImage.file.error}</span>}</div><div className="dataset-selected__actions"><button type="button" className="icon-button" onClick={() => imageInputRef.current?.click()} disabled={singleImage.isProcessing || singleImage.isConverting} aria-label="Replace MRI image"><FolderUp size={15}/></button><button type="button" className="icon-button" onClick={singleImage.removeFile} disabled={singleImage.isProcessing || singleImage.isConverting} aria-label="Remove MRI image"><Trash2 size={15}/></button></div></div>{singleImage.file.previewUrl && <div className="single-image-preview"><img src={singleImage.file.previewUrl} alt="Original selected MRI preview"/><span>Original image</span></div>}</div>
          )}

          {singleImage.error && <ErrorMessage title="Image could not be processed" message={singleImage.error}/>} 
          {singleImage.isProcessing && <LoadingState progress={singleImage.uploadProgress}/>} 
          {singleImage.result && <section className="single-image-result" role="status"><div className="single-image-result__heading"><Check size={17}/><div><strong>Image preprocessing completed successfully</strong><span>Original {singleImage.result.original_dimensions.width} × {singleImage.result.original_dimensions.height} · Processed 240 × 240</span></div></div><div className="single-image-result__preview"><img src={`data:${singleImage.result.image_mime_type};base64,${singleImage.result.processed_image_base64}`} alt="Processed 240 by 240 grayscale MRI preview"/><span>Processed preview · 240 × 240</span></div><p>Single-image mode is not compatible with the four-modality segmentation model. No mask or confidence score was generated.</p></section>}

          <div className="analysis-actions"><div className="analysis-actions__hint"><AlertTriangle size={15}/><span>Conversion creates a one-channel HDF5 file and does not add missing MRI modalities.</span></div><div className="analysis-actions__buttons">{singleImage.file && <button className="button button--secondary" type="button" onClick={singleImage.reset}><RotateCcw size={14}/>Reset</button>}<button className="button button--secondary" type="button" disabled={!singleImage.file || singleImage.file.status !== "ready" || singleImage.isProcessing || singleImage.isConverting} onClick={() => void singleImage.convertToH5()}><Download size={14}/>{singleImage.isConverting ? "Creating HDF5…" : "Download HDF5"}</button><button className="button button--primary" type="button" disabled={!singleImage.file || singleImage.file.status !== "ready" || singleImage.isProcessing} onClick={() => void singleImage.process()}>{singleImage.isProcessing ? "Processing…" : "Process image"}</button></div></div>
        </div>
      )}
    </div>
  );
}
