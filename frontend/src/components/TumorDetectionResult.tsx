import { AlertTriangle, Check } from "lucide-react";

interface TumorDetectionResultProps {
  predictedTumorPixels: number;
}

export function TumorDetectionResult({ predictedTumorPixels }: TumorDetectionResultProps) {
  const tumorRegionDetected = predictedTumorPixels > 0;

  return (
    <section
      className={`tumor-detection-result ${tumorRegionDetected ? "is-detected" : "is-clear"}`}
      aria-labelledby="tumor-detection-result-title"
      role="status"
    >
      <div className="tumor-detection-result__summary">
        <span className="tumor-detection-result__icon" aria-hidden="true">
          {tumorRegionDetected ? <AlertTriangle size={20} /> : <Check size={20} />}
        </span>
        <div className="tumor-detection-result__copy">
          <span className="eyebrow">MODEL SEGMENTATION OUTPUT</span>
          <h3 id="tumor-detection-result-title">Tumor Detection Result</h3>
          <p className="tumor-detection-result__message">
            {tumorRegionDetected ? "Tumor Region Detected" : "No Tumor Region Detected"}
          </p>
        </div>
      </div>
      <div className="tumor-detection-result__count">
        <span>Predicted tumor pixels</span>
        <strong>{predictedTumorPixels.toLocaleString()}</strong>
      </div>
      <p className="tumor-detection-result__disclaimer">
        Experimental AI segmentation output. This result is not a medical diagnosis and must not replace professional medical evaluation.
      </p>
    </section>
  );
}