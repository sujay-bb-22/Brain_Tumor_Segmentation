// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createBatchResultsCsv,
  MAX_BATCH_FILE_BYTES,
  validateBatchHdf5File,
} from "../hooks/useBatchAnalysis";
import type { BatchSample } from "../hooks/useBatchAnalysis";
import type { PredictionResult } from "../types/api";
import { BatchAnalysisPanel } from "./BatchAnalysisPanel";

const apiMocks = vi.hoisted(() => ({ submitHdf5Prediction: vi.fn() }));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
vi.mock("../services/api", () => ({
  ApiError: class ApiError extends Error {
    code: string;
    constructor(message: string, code: string) {
      super(message);
      this.code = code;
    }
  },
  submitHdf5Prediction: apiMocks.submitHdf5Prediction,
  submitDatasetPreparation: vi.fn(),
}));

const png = "data:image/png;base64,AA==";

function makePrediction(tumorPixels: number, withGroundTruth = true): PredictionResult {
  return {
    prediction_status: "success",
    tumor_detected: tumorPixels > 0,
    tumor_pixel_count: tumorPixels,
    tumor_percentage: tumorPixels / 576,
    tumor_area_percentage: tumorPixels / 576,
    inference_duration_ms: 12.5,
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
    ground_truth_available: withGroundTruth,
    ground_truth_mask_base64: withGroundTruth ? "AA==" : null,
    ground_truth_pixel_count: withGroundTruth ? 2 : null,
    sample_dice: withGroundTruth ? 0.5 : null,
    sample_iou: withGroundTruth ? 0.33 : null,
    sample_precision: withGroundTruth ? 0.5 : null,
    sample_recall: withGroundTruth ? 0.5 : null,
    image_mime_type: "image/png",
    images: {
      original: png,
      mask: png,
      overlay: png,
      probability: png,
      modalities: { FLAIR: png, T1: png, T1ce: png, T2: png },
      ...(withGroundTruth ? { groundTruth: png } : {}),
    },
  };
}

function makeFile(name: string, content = "file contents"): File {
  return new File([content], name, { type: "application/x-hdf5" });
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

let root: Root | null = null;
let container: HTMLDivElement | null = null;

function mountPanel(): HTMLDivElement {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root?.render(<BatchAnalysisPanel />));
  return container;
}

async function selectFiles(panel: HTMLElement, files: File[]): Promise<void> {
  const input = panel.querySelector<HTMLInputElement>('input[aria-label="Choose multiple HDF5 samples"]');
  if (!input) throw new Error("Batch file input not found");
  Object.defineProperty(input, "files", { configurable: true, value: files });
  await act(async () => {
    input.dispatchEvent(new Event("change", { bubbles: true }));
    await Promise.resolve();
  });
}

async function clickText(panel: HTMLElement, text: string): Promise<void> {
  const button = Array.from(panel.querySelectorAll("button")).find(
    (candidate) => candidate.textContent?.trim() === text,
  );
  if (!button) throw new Error(`Button not found: ${text}`);
  await act(async () => {
    button.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

async function waitForText(panel: HTMLElement, text: string): Promise<void> {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    if (panel.textContent?.includes(text)) return;
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
  }
  throw new Error(`Text did not appear: ${text}`);
}

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  apiMocks.submitHdf5Prediction.mockReset();
});

describe("Batch MRI Analysis", () => {
  it("accepts multiple .h5 files in one selection and displays names and sizes", async () => {
    const panel = mountPanel();
    expect(Array.from(panel.querySelectorAll("button")).find((button) => button.textContent?.trim() === "Run Batch Analysis")?.disabled).toBe(true);
    await selectFiles(panel, [makeFile("first.h5"), makeFile("second.h5")]);
    expect(panel.textContent).toContain("2 selected samples");
    expect(panel.textContent).toContain("first.h5");
    expect(panel.textContent).toContain("second.h5");
    expect(panel.textContent).toContain("0.00 MB");
    expect(panel.querySelector<HTMLInputElement>("input[multiple]")).not.toBeNull();
  });

  it("accepts only .h5 files and rejects empty or oversized files", () => {
    expect(validateBatchHdf5File(makeFile("sample.H5"))).toBeNull();
    expect(validateBatchHdf5File(makeFile("sample.hdf5"))).toContain("Only .h5");
    expect(validateBatchHdf5File(new File([], "empty.h5"))).toBe("File is empty.");
    const oversized = makeFile("large.h5");
    Object.defineProperty(oversized, "size", { configurable: true, value: MAX_BATCH_FILE_BYTES + 1 });
    expect(validateBatchHdf5File(oversized)).toContain("10 MB");
  });

  it("removes individual files and clears the whole selection", async () => {
    const panel = mountPanel();
    await selectFiles(panel, [makeFile("remove.h5"), makeFile("keep.h5")]);
    await act(async () => {
      panel.querySelector<HTMLButtonElement>('button[aria-label="Remove remove.h5"]')?.click();
      await Promise.resolve();
    });
    expect(panel.textContent).not.toContain("remove.h5");
    expect(panel.textContent).toContain("keep.h5");
    await clickText(panel, "Clear All");
    expect(panel.textContent).toContain("No HDF5 samples selected.");
    expect(panel.textContent).toContain("0 selected samples");
  });

  it("prevents duplicate filenames, ignoring case", async () => {
    const panel = mountPanel();
    await selectFiles(panel, [makeFile("sample.h5"), makeFile("SAMPLE.H5")]);
    expect(panel.textContent).toContain("1 selected samples");
    expect(panel.textContent).toContain("Duplicate file selection was ignored.");
  });

  it("processes files sequentially and updates progress after each request", async () => {
    const panel = mountPanel();
    await selectFiles(panel, [makeFile("one.h5"), makeFile("two.h5")]);
    const first = deferred<PredictionResult>();
    const second = deferred<PredictionResult>();
    const calls: string[] = [];
    apiMocks.submitHdf5Prediction.mockImplementation((file: File) => {
      calls.push(file.name);
      return calls.length === 1 ? first.promise : second.promise;
    });

    await clickText(panel, "Run Batch Analysis");
    expect(calls).toEqual(["one.h5"]);
    expect(panel.textContent).toContain("Processing sample 1 of 2");

    await act(async () => {
      first.resolve(makePrediction(4));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(calls).toEqual(["one.h5", "two.h5"]);
    expect(panel.textContent).toContain("1 completed of 2");
    expect(panel.textContent).toContain("Processing sample 2 of 2");

    await act(async () => {
      second.resolve(makePrediction(0));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await waitForText(panel, "BATCH SUMMARY");
    expect(panel.textContent).toContain("Successful2");
    expect(panel.textContent).toContain("Predicted tumor pixels total4");
  });

  it("continues after one sample fails and preserves successful results", async () => {
    const panel = mountPanel();
    await selectFiles(panel, [makeFile("ok.h5"), makeFile("bad.h5"), makeFile("also-ok.h5")]);
    const calls: string[] = [];
    apiMocks.submitHdf5Prediction.mockImplementation((file: File) => {
      calls.push(file.name);
      if (file.name === "bad.h5") return Promise.reject(new Error("Corrupted HDF5 sample"));
      return Promise.resolve(makePrediction(5));
    });

    await clickText(panel, "Run Batch Analysis");
    await waitForText(panel, "Corrupted HDF5 sample");
    expect(calls).toEqual(["ok.h5", "bad.h5", "also-ok.h5"]);
    await waitForText(panel, "BATCH SUMMARY");
    expect(panel.textContent).toContain("Successful2");
    expect(panel.textContent).toContain("Failed1");
    expect(panel.textContent).toContain("Tumor Region Detected");
  });

  it("shows prediction-only detection for positive and negative masks and hides missing-ground-truth metrics", async () => {
    const panel = mountPanel();
    await selectFiles(panel, [makeFile("positive.h5"), makeFile("negative.h5")]);
    apiMocks.submitHdf5Prediction
      .mockResolvedValueOnce(makePrediction(7, false))
      .mockResolvedValueOnce(makePrediction(0, false));
    await clickText(panel, "Run Batch Analysis");
    await waitForText(panel, "No Tumor Region Detected");
    expect(panel.textContent).toContain("Tumor Region Detected");
    expect(panel.textContent).toContain("No Tumor Region Detected");
    expect(panel.textContent).not.toContain("Sample Dice");
    expect(panel.textContent).not.toContain("Sample IoU");
    expect(panel.textContent).not.toContain("Sample precision");
    expect(panel.textContent).not.toContain("Sample recall");
  });

  it("switches between successful samples without issuing more inference requests", async () => {
    const panel = mountPanel();
    await selectFiles(panel, [makeFile("positive.h5"), makeFile("negative.h5")]);
    apiMocks.submitHdf5Prediction
      .mockResolvedValueOnce(makePrediction(7, true))
      .mockResolvedValueOnce(makePrediction(0, false));
    await clickText(panel, "Run Batch Analysis");
    await waitForText(panel, "BATCH SUMMARY");
    const callCount = apiMocks.submitHdf5Prediction.mock.calls.length;
    expect(panel.querySelector('[aria-label="Visual results for positive.h5"]')).not.toBeNull();
    expect(panel.textContent).toContain("FLAIR MRI");
    expect(panel.textContent).toContain("T1 MRI");
    expect(panel.textContent).toContain("T1ce MRI");
    expect(panel.textContent).toContain("T2 MRI");

    await act(async () => {
      panel.querySelector<HTMLButtonElement>("button.batch-sample-select:nth-of-type(1)")?.click();
      await Promise.resolve();
    });
    await act(async () => {
      panel.querySelectorAll<HTMLButtonElement>(".batch-sample-select")[1]?.click();
      await Promise.resolve();
    });
    expect(panel.querySelector('[aria-label="Visual results for negative.h5"]')).not.toBeNull();
    expect(apiMocks.submitHdf5Prediction).toHaveBeenCalledTimes(callCount);
  });

  it("exports actual results with blank metrics when ground truth is unavailable", () => {
    const file = makeFile("sample,one.h5");
    const samples: BatchSample[] = [{
      id: "sample-1",
      file,
      status: "failed",
      result: null,
      error: "Inference failed at C:\\Users\\private\\uploads\\sample.h5",
    }, {
      id: "sample-2",
      file: makeFile("positive.h5"),
      status: "success",
      result: makePrediction(3, false),
      error: null,
    }];
    const csv = createBatchResultsCsv(samples);
    const lines = csv.replace(/^\uFEFF/, "").split("\r\n");
    expect(lines[0]).toBe("filename,processing_status,detection_result,predicted_tumor_pixels,dice,iou,precision,recall,inference_time_ms,error");
    expect(lines[1]).toContain('"sample,one.h5",failed,,,,,,,,Inference failed at [local path]');
    expect(lines[2]).toContain("positive.h5,success,Tumor Region Detected,3,,,,,12.5,");
    expect(csv).not.toContain("C:\\Users\\private");
  });

  it("does not start duplicate batch execution", async () => {
    const panel = mountPanel();
    await selectFiles(panel, [makeFile("one.h5")]);
    const request = deferred<PredictionResult>();
    apiMocks.submitHdf5Prediction.mockReturnValue(request.promise);
    await clickText(panel, "Run Batch Analysis");
    expect(apiMocks.submitHdf5Prediction).toHaveBeenCalledTimes(1);
    const runButton = Array.from(panel.querySelectorAll("button")).find((button) => button.textContent?.trim() === "Run Batch Analysis");
    expect(runButton?.disabled).toBe(true);
  });

  it("cancels between samples without pretending to abort the active request", async () => {
    const panel = mountPanel();
    await selectFiles(panel, [makeFile("active.h5"), makeFile("next.h5")]);
    const active = deferred<PredictionResult>();
    const signals: AbortSignal[] = [];
    apiMocks.submitHdf5Prediction.mockImplementation((_file: File, signal: AbortSignal) => {
      signals.push(signal);
      return active.promise;
    });
    await clickText(panel, "Run Batch Analysis");
    await clickText(panel, "Cancel after current sample");
    expect(panel.textContent).toContain("active request will finish");
    expect(signals[0].aborted).toBe(false);

    await act(async () => {
      active.resolve(makePrediction(2));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await waitForText(panel, "Batch processing stopped after the active request");
    expect(apiMocks.submitHdf5Prediction).toHaveBeenCalledTimes(1);
    expect(panel.textContent).toContain("Cancelled");
    expect(panel.textContent).toContain("active.h5");

    await clickText(panel, "Clear All");
    expect(panel.textContent).toContain("No HDF5 samples selected.");
  });
});
