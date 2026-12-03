import { useMemo } from "react";
import { AlertTriangle, Check, CircleHelp, FileCheck2, FileStack, RotateCcw, ScanLine, ShieldCheck, UploadCloud } from "lucide-react";
import { ErrorMessage, LoadingState } from "../components/Status";
import { AnalyzeButton, ModalityUploadCard } from "../components/Uploads";
import { ResultsViewer } from "../components/ResultsViewer";
import type { ApiStatusState } from "../hooks/useApiStatus";
import type { AnalysisState } from "../hooks/useAnalysis";
import { MODALITIES } from "../types/analysis";

interface AnalysisPageProps {
  analysis: AnalysisState;
  apiStatus: ApiStatusState;
}

export function AnalysisPage({ analysis, apiStatus }: AnalysisPageProps) {
  const readyCount = MODALITIES.filter((modality) => analysis.files[modality]?.status === "ready").length;
  const hasFiles = MODALITIES.some((modality) => analysis.files[modality] !== null);
  const allReady = readyCount === MODALITIES.length;
  const dimensionsMismatch = useMemo(() => {
    const dimensions = MODALITIES.map((modality) => analysis.files[modality])
      .filter((entry) => entry?.width && entry.height)
      .map((entry) => `${entry?.width}x${entry?.height}`);
    return new Set(dimensions).size > 1;
  }, [analysis.files]);
  const canAnalyze = allReady && analysis.alignmentConfirmed && !dimensionsMismatch;

  const modelUnavailable = apiStatus.online && apiStatus.health?.model_status !== "ready";
  const workflowSteps = [
    { label: "Upload", detail: "4 modalities", icon: UploadCloud, complete: allReady },
    { label: "Validate", detail: "Sizes + alignment", icon: FileCheck2, complete: allReady && analysis.alignmentConfirmed && !dimensionsMismatch },
    { label: "Analyze", detail: "Backend inference", icon: ScanLine, complete: analysis.isAnalyzing || Boolean(analysis.result) },
    { label: "Results", detail: "Segmentation views", icon: FileStack, complete: Boolean(analysis.result) },
  ];

  return (
    <div className="analysis-page page-enter">
      <section className="analysis-intro">
        <div className="analysis-intro__icon"><FileStack size={20} /></div>
        <div>
          <span className="eyebrow">MULTI-MODAL INPUT</span>
          <h2>Upload one corresponding slice</h2>
          <p>Upload four corresponding, spatially aligned MRI modality images from the same patient and slice.</p>
        </div>
        <span className="required-count"><strong>{readyCount}</strong><span>of 4 ready</span></span>
      </section>

      <section className="workflow-progress" aria-label="MRI analysis workflow">
        <div className="workflow-progress__heading"><span className="eyebrow">ANALYSIS WORKFLOW</span><strong>{analysis.result ? "Analysis complete" : analysis.isAnalyzing ? "Analysis in progress" : readyCount === 4 ? "Ready for review" : "Prepare MRI inputs"}</strong></div>
        <ol>
          {workflowSteps.map(({ label, detail, icon: Icon, complete }, index) => (
            <li key={label} className={complete ? "is-complete" : ""} aria-current={analysis.result ? (index === 3 ? "step" : undefined) : undefined}>
              <span className="workflow-step__number">{complete ? <Check size={14} /> : `0${index + 1}`}</span>
              <span className="workflow-step__icon"><Icon size={16} /></span>
              <span className="workflow-step__copy"><strong>{label}</strong><small>{detail}</small></span>
            </li>
          ))}
        </ol>
      </section>

      {modelUnavailable && (
        <div className="backend-notice" role="status">
          <AlertTriangle size={18} />
          <p><strong>Model unavailable.</strong> The API is reachable, but inference is not ready. {apiStatus.health?.error ?? "Its checkpoint and preprocessing contract may be unverified."} Submitting will return the backend’s actual error; no local prediction will be generated.</p>
        </div>
      )}
      {apiStatus.online === false && (
        <div className="backend-notice backend-notice--offline" role="status">
          <AlertTriangle size={18} />
          <p><strong>API offline.</strong> You can prepare and validate the four images. Analysis requests will display the connection error until the backend is reachable.</p>
        </div>
      )}

      <div className="upload-section-heading">
        <div><span className="eyebrow">REQUIRED MODALITIES</span><h2>MRI input set</h2></div>
        <span className="format-note">PNG · JPEG · BMP · TIFF <span>·</span> up to 10 MB each</span>
      </div>
      <div className="upload-grid">
        {MODALITIES.map((modality, index) => (
          <ModalityUploadCard
            key={modality}
            modality={modality}
            number={`0${index + 1}`}
            entry={analysis.files[modality]}
            onFile={analysis.selectFile}
            onRemove={analysis.removeFile}
            disabled={analysis.isAnalyzing}
          />
        ))}
      </div>

      {dimensionsMismatch && (
        <div className="inline-validation" role="alert"><AlertTriangle size={16} /><span>Source dimensions differ across modalities. Use corresponding registered images with matching dimensions.</span></div>
      )}

      <section className="alignment-check">
        <label className="check-control">
          <input
            type="checkbox"
            checked={analysis.alignmentConfirmed}
            onChange={(event) => analysis.setAlignmentConfirmed(event.target.checked)}
            disabled={analysis.isAnalyzing}
          />
          <span className="check-control__box"><Check size={13} /></span>
          <span className="check-control__text"><strong>I confirm these are corresponding modalities from the same patient and MRI slice.</strong><small>They are spatially aligned and registered. This confirmation is an uploader attestation; the application cannot verify it from image files.</small></span>
        </label>
        <span className="alignment-check__icon"><ShieldCheck size={18} /></span>
      </section>

      {analysis.error && <ErrorMessage title="Analysis could not be completed" message={analysis.error} />}
      {analysis.isAnalyzing && <LoadingState progress={analysis.uploadProgress} />}

      <div className="analysis-actions">
        <div className="analysis-actions__hint"><CircleHelp size={15} /><span>{!allReady ? "Add and validate all four modality images to continue." : !analysis.alignmentConfirmed ? "Confirm the images belong to one aligned patient slice." : dimensionsMismatch ? "The four image dimensions must match." : "The backend will run inference only if its verified model is ready."}</span></div>
        <div className="analysis-actions__buttons">
          {!analysis.result && (hasFiles || analysis.error) && (
            <button className="button button--secondary" type="button" onClick={analysis.reset}>
              <RotateCcw size={14} /> Reset inputs
            </button>
          )}
          <AnalyzeButton disabled={!canAnalyze} loading={analysis.isAnalyzing} progress={analysis.uploadProgress} onAnalyze={() => void analysis.analyze()} />
        </div>
      </div>

      {analysis.result ? (
        <section className="analysis-success" role="status">
          <Check size={18} />
          <div><strong>Segmentation response received</strong><span>Four result views and slice metrics are ready below.</span></div>
        </section>
      ) : null}
      {analysis.result ? (
        <ResultsViewer result={analysis.result} onReset={analysis.reset} />
      ) : (
        <section className="results-empty" aria-label="No prediction result">
          <div className="results-empty__mark"><FileStack size={21} /></div>
          <div><span className="eyebrow">ANALYSIS OUTPUT</span><h2>No result yet</h2><p>A result appears here only after a successful response from the segmentation API.</p></div>
          <span className="results-empty__status">Awaiting inference</span>
        </section>
      )}
    </div>
  );
}
