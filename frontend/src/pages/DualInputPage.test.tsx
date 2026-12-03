// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TumorDetectionResult } from "../components/TumorDetectionResult";
import { useDatasetAnalysis } from "../hooks/useDatasetAnalysis";
import type { ApiStatusState } from "../hooks/useApiStatus";
import type { DatasetAnalysisState } from "../hooks/useDatasetAnalysis";
import type { PredictionResult } from "../types/api";
import type { SingleImageAnalysisState } from "../hooks/useSingleImageAnalysis";
import { DualInputPage } from "./DualInputPage";

const apiMocks = vi.hoisted(() => ({
  submitDatasetPreparation: vi.fn(),
  submitHdf5Prediction: vi.fn(),
}));

vi.mock("../services/api", () => ({
  ApiError: class ApiError extends Error {
    code: string;
    constructor(message: string, code: string) {
      super(message);
      this.code = code;
    }
  },
  submitDatasetPreparation: apiMocks.submitDatasetPreparation,
  submitHdf5Prediction: apiMocks.submitHdf5Prediction,
}));

const image = "data:image/png;base64,AA==";

function predictionResult(
  tumorPixelCount: number,
  groundTruthAvailable: boolean,
): PredictionResult {
  return {
    prediction_status: "success",
    tumor_detected: tumorPixelCount > 0,
    tumor_pixel_count: tumorPixelCount,
    tumor_percentage: (tumorPixelCount / (240 * 240)) * 100,
    tumor_area_percentage: (tumorPixelCount / (240 * 240)) * 100,
    inference_duration_ms: 10,
    binary_mask_base64: "AA==",
    original_mri_base64: "AA==",
    segmentation_overlay_base64: "AA==",
    probability_map_base64: "AA==",
    mri_modalities_base64: {
      FLAIR: "AA==",
      T1: "AA==",
      T1ce: "AA==",
      T2: "AA==",
    },
    ground_truth_available: groundTruthAvailable,
    ground_truth_mask_base64: groundTruthAvailable ? "AA==" : null,
    ground_truth_pixel_count: groundTruthAvailable ? 2 : null,
    sample_dice: groundTruthAvailable ? 0.5 : null,
    sample_iou: groundTruthAvailable ? 0.33 : null,
    sample_precision: groundTruthAvailable ? 0.5 : null,
    sample_recall: groundTruthAvailable ? 0.5 : null,
    image_mime_type: "image/png",
    images: {
      original: image,
      mask: image,
      overlay: image,
      probability: image,
      modalities: { FLAIR: image, T1: image, T1ce: image, T2: image },
      ...(groundTruthAvailable ? { groundTruth: image } : {}),
    },
  };
}

function renderDatasetPage(prediction: PredictionResult): string {
  const dataset: DatasetAnalysisState = {
    file: null,
    isPreparing: false,
    uploadProgress: null,
    result: null,
    prediction,
    isPredicting: false,
    error: null,
    selectFile: () => undefined,
    removeFile: () => undefined,
    prepare: async () => undefined,
    predict: async () => undefined,
    reset: () => undefined,
  };

  return renderToStaticMarkup(
    <DualInputPage
      dataset={dataset}
      singleImage={{} as SingleImageAnalysisState}
      apiStatus={{ online: true, health: null, error: null, checkedAt: null } satisfies ApiStatusState}
    />,
  );
}

function HookHarness() {
  const state = useDatasetAnalysis();
  const file = new File(["sample"], "sample.h5", { type: "application/x-hdf5" });

  return (
    <div>
      <button type="button" onClick={() => state.selectFile(file)}>Select sample</button>
      <button type="button" onClick={() => void state.predict()}>Run inference</button>
      <button type="button" onClick={state.reset}>Reset</button>
      {state.isPredicting && <p data-testid="loading">Inference loading</p>}
      {state.error && <p data-testid="error">{state.error}</p>}
      {state.prediction && <TumorDetectionResult predictedTumorPixels={state.prediction.tumor_pixel_count} />}
    </div>
  );
}

let root: Root | null = null;
let container: HTMLDivElement | null = null;

function mountHookHarness(): HTMLDivElement {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root?.render(<HookHarness />));
  return container;
}

async function click(containerElement: HTMLElement, label: string): Promise<void> {
  const button = Array.from(containerElement.querySelectorAll("button")).find(
    (candidate) => candidate.textContent === label,
  );
  if (!button) throw new Error(`Button not found: ${label}`);
  await act(async () => {
    button.click();
    await Promise.resolve();
  });
}

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  apiMocks.submitDatasetPreparation.mockReset();
  apiMocks.submitHdf5Prediction.mockReset();
});

describe("HDF5 tumor detection result", () => {
  it("displays a detected result for a non-empty predicted mask", () => {
    const html = renderToStaticMarkup(
      <TumorDetectionResult predictedTumorPixels={12} />,
    );
    expect(html).toContain("Tumor Detection Result");
    expect(html).toContain("Tumor Region Detected");
    expect(html).toContain("is-detected");
    expect(html).toContain(">12</strong>");
  });

  it("displays no detected region for an empty predicted mask", () => {
    const html = renderToStaticMarkup(
      <TumorDetectionResult predictedTumorPixels={0} />,
    );
    expect(html).toContain("No Tumor Region Detected");
    expect(html).toContain(">0</strong>");
    expect(html).toContain("is-clear");
  });

  it("shows the tumor-pixel count and required non-diagnostic disclaimer", () => {
    const html = renderToStaticMarkup(
      <TumorDetectionResult predictedTumorPixels={1234} />,
    );
    expect(html).toContain("1,234");
    expect(html).toContain("Experimental AI segmentation output. This result is not a medical diagnosis and must not replace professional medical evaluation.");
  });

  it("shows detection without ground truth and hides comparison metrics", () => {
    const html = renderDatasetPage(predictionResult(8, false));
    expect(html).toContain("Tumor Region Detected");
    expect(html).toContain("Original MRI input");
    expect(html).toContain("Actual predicted mask");
    expect(html).toContain("Prediction overlay");
    expect(html).not.toContain("Sample Dice");
    expect(html).not.toContain("Sample IoU");
    expect(html).not.toContain("Sample precision");
    expect(html).not.toContain("Sample recall");
    expect(html.indexOf("Tumor Detection Result")).toBeLessThan(
      html.indexOf("segmentation-comparison-grid"),
    );
  });

  it("preserves ground-truth, prediction, visualization, and metric display", () => {
    const html = renderDatasetPage(predictionResult(8, true));
    expect(html).toContain("Ground-truth mask");
    expect(html).toContain("Actual predicted mask");
    expect(html).toContain("Prediction overlay");
    expect(html).toContain("Sample Dice");
    expect(html).toContain("Sample IoU");
    expect(html).toContain("Sample precision");
    expect(html).toContain("Sample recall");
  });

  it("does not show a detection result before successful inference", async () => {
    const mounted = mountHookHarness();
    await click(mounted, "Select sample");
    expect(mounted.textContent).not.toContain("Tumor Detection Result");
  });

  it("clears the result when selecting a new sample and while a new inference loads", async () => {
    const mounted = mountHookHarness();
    apiMocks.submitHdf5Prediction.mockResolvedValueOnce(predictionResult(9, false));
    await click(mounted, "Select sample");
    await click(mounted, "Run inference");
    expect(mounted.textContent).toContain("Tumor Region Detected");

    await click(mounted, "Select sample");
    expect(mounted.textContent).not.toContain("Tumor Detection Result");

    let resolveRequest!: (value: PredictionResult) => void;
    apiMocks.submitHdf5Prediction.mockReturnValueOnce(
      new Promise<PredictionResult>((resolve) => { resolveRequest = resolve; }),
    );
    await click(mounted, "Run inference");
    expect(mounted.textContent).toContain("Inference loading");
    expect(mounted.textContent).not.toContain("Tumor Detection Result");

    await act(async () => {
      resolveRequest(predictionResult(0, false));
      await Promise.resolve();
    });
    expect(mounted.textContent).toContain("No Tumor Region Detected");
  });

  it("does not leave a stale detection result after inference fails", async () => {
    const mounted = mountHookHarness();
    apiMocks.submitHdf5Prediction.mockResolvedValueOnce(predictionResult(9, false));
    await click(mounted, "Select sample");
    await click(mounted, "Run inference");
    expect(mounted.textContent).toContain("Tumor Region Detected");

    apiMocks.submitHdf5Prediction.mockRejectedValueOnce(new Error("Inference unavailable"));
    await click(mounted, "Run inference");
    expect(mounted.textContent).toContain("Inference unavailable");
    expect(mounted.textContent).not.toContain("Tumor Detection Result");
  });

  it("clears the detection result when the workflow is reset", async () => {
    const mounted = mountHookHarness();
    apiMocks.submitHdf5Prediction.mockResolvedValueOnce(predictionResult(9, false));
    await click(mounted, "Select sample");
    await click(mounted, "Run inference");
    expect(mounted.textContent).toContain("Tumor Region Detected");
    await click(mounted, "Reset");
    expect(mounted.textContent).not.toContain("Tumor Detection Result");
  });
});
