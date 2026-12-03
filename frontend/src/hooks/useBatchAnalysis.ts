import { useEffect, useRef, useState } from "react";
import { submitHdf5Prediction } from "../services/api";
import type { PredictionResult } from "../types/api";

export const MAX_BATCH_FILE_BYTES = 10 * 1024 * 1024;

export type BatchSampleStatus = "queued" | "processing" | "success" | "failed" | "cancelled";

export interface BatchSample {
  id: string;
  file: File;
  status: BatchSampleStatus;
  result: PredictionResult | null;
  error: string | null;
}

export interface BatchAnalysisState {
  samples: BatchSample[];
  selectionErrors: string[];
  isProcessing: boolean;
  currentFileName: string | null;
  cancelAfterCurrent: boolean;
  wasCancelled: boolean;
  selectedSampleId: string | null;
  completedCount: number;
  successfulCount: number;
  failedCount: number;
  progressPercentage: number;
  addFiles: (files: File[]) => void;
  removeFile: (sampleId: string) => void;
  clearAll: () => void;
  selectSample: (sampleId: string) => void;
  run: () => Promise<void>;
  cancel: () => void;
}

export function validateBatchHdf5File(file: File): string | null {
  if (!file.name.toLowerCase().endsWith(".h5")) return "Only .h5 files can be used for batch inference.";
  if (file.size === 0) return "File is empty.";
  if (file.size > MAX_BATCH_FILE_BYTES) return "File exceeds the 10 MB limit.";
  return null;
}

function csvEscape(value: string | number | null): string {
  if (value === null) return "";
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function sanitizeCsvError(error: string | null): string | null {
  return error?.replace(/\b[A-Za-z]:\\[^\s,;]+/g, "[local path]") ?? null;
}

export function createBatchResultsCsv(samples: BatchSample[]): string {
  const columns = [
    "filename",
    "processing_status",
    "detection_result",
    "predicted_tumor_pixels",
    "dice",
    "iou",
    "precision",
    "recall",
    "inference_time_ms",
    "error",
  ];
  const rows = samples.map((sample) => {
    const result = sample.result;
    const hasGroundTruth = result?.ground_truth_available === true;
    const detection = result
      ? result.tumor_pixel_count > 0
        ? "Tumor Region Detected"
        : "No Tumor Region Detected"
      : null;
    return [
      sample.file.name,
      sample.status,
      detection,
      result?.tumor_pixel_count ?? null,
      hasGroundTruth ? result.sample_dice ?? null : null,
      hasGroundTruth ? result.sample_iou ?? null : null,
      hasGroundTruth ? result.sample_precision ?? null : null,
      hasGroundTruth ? result.sample_recall ?? null : null,
      result?.inference_duration_ms ?? null,
      sanitizeCsvError(sample.error),
    ].map(csvEscape).join(",");
  });
  return `\uFEFF${columns.join(",")}\r\n${rows.join("\r\n")}`;
}

export function downloadBatchResultsCsv(samples: BatchSample[]): void {
  const blob = new Blob([createBatchResultsCsv(samples)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "batch_mri_results.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function useBatchAnalysis(): BatchAnalysisState {
  const [samples, setSamples] = useState<BatchSample[]>([]);
  const [selectionErrors, setSelectionErrors] = useState<string[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentFileName, setCurrentFileName] = useState<string | null>(null);
  const [cancelAfterCurrent, setCancelAfterCurrent] = useState(false);
  const [wasCancelled, setWasCancelled] = useState(false);
  const [selectedSampleId, setSelectedSampleId] = useState<string | null>(null);
  const runningRef = useRef(false);
  const cancelRequestedRef = useRef(false);
  const mountedRef = useRef(false);
  const idSequenceRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cancelRequestedRef.current = true;
    };
  }, []);

  const addFiles = (files: File[]) => {
    if (isProcessing || files.length === 0) return;

    const hasFinishedBatch = samples.some((sample) =>
      sample.status === "success" || sample.status === "failed" || sample.status === "cancelled",
    );
    const existingSamples = hasFinishedBatch ? [] : samples;
    const names = new Set(existingSamples.map((sample) => sample.file.name.toLocaleLowerCase()));
    const accepted: BatchSample[] = [];
    const errors: string[] = [];

    for (const file of files) {
      const validationError = validateBatchHdf5File(file);
      if (validationError) {
        errors.push(`${file.name}: ${validationError}`);
        continue;
      }
      const normalizedName = file.name.toLocaleLowerCase();
      if (names.has(normalizedName)) {
        errors.push(`${file.name}: Duplicate file selection was ignored.`);
        continue;
      }
      names.add(normalizedName);
      idSequenceRef.current += 1;
      accepted.push({
        id: `${Date.now()}-${idSequenceRef.current}`,
        file,
        status: "queued",
        result: null,
        error: null,
      });
    }

    if (accepted.length > 0) {
      setSamples([...existingSamples, ...accepted]);
      setSelectedSampleId(null);
      setWasCancelled(false);
    }
    setSelectionErrors(errors);
  };

  const removeFile = (sampleId: string) => {
    if (isProcessing) return;
    setSamples((current) => current.filter((sample) => sample.id !== sampleId));
    setSelectedSampleId((current) => current === sampleId ? null : current);
  };

  const clearAll = () => {
    if (isProcessing) return;
    setSamples([]);
    setSelectionErrors([]);
    setSelectedSampleId(null);
    setCurrentFileName(null);
    setCancelAfterCurrent(false);
    setWasCancelled(false);
    cancelRequestedRef.current = false;
  };

  const selectSample = (sampleId: string) => {
    const sample = samples.find((item) => item.id === sampleId);
    if (sample?.status === "success") setSelectedSampleId(sampleId);
  };

  const cancel = () => {
    if (!isProcessing) return;
    cancelRequestedRef.current = true;
    setCancelAfterCurrent(true);
  };

  const run = async () => {
    if (runningRef.current || isProcessing || !samples.some((sample) => sample.status === "queued")) return;

    runningRef.current = true;
    cancelRequestedRef.current = false;
    setIsProcessing(true);
    setWasCancelled(false);
    setCancelAfterCurrent(false);
    setSelectionErrors([]);
    setSelectedSampleId(null);

    const queuedSamples = samples.filter((sample) => sample.status === "queued");
    setSamples((current) => current.map((sample) =>
      sample.status === "queued" ? { ...sample, result: null, error: null } : sample,
    ));

    try {
      for (let index = 0; index < queuedSamples.length; index += 1) {
        if (cancelRequestedRef.current || !mountedRef.current) {
          setSamples((current) => current.map((sample) =>
            sample.status === "queued" ? { ...sample, status: "cancelled" } : sample,
          ));
          break;
        }

        const sample = queuedSamples[index];
        setCurrentFileName(sample.file.name);
        setSamples((current) => current.map((item) =>
          item.id === sample.id ? { ...item, status: "processing" } : item,
        ));

        try {
          const result = await submitHdf5Prediction(
            sample.file,
            new AbortController().signal,
            () => undefined,
          );
          if (!mountedRef.current) return;
          setSamples((current) => current.map((item) =>
            item.id === sample.id ? { ...item, status: "success", result, error: null } : item,
          ));
          setSelectedSampleId((current) => current ?? sample.id);
        } catch (requestError) {
          if (!mountedRef.current) return;
          const message = requestError instanceof Error ? requestError.message : "HDF5 inference failed.";
          setSamples((current) => current.map((item) =>
            item.id === sample.id ? { ...item, status: "failed", result: null, error: message } : item,
          ));
        }
      }
    } finally {
      if (mountedRef.current) {
        const cancelled = cancelRequestedRef.current;
        setSamples((current) => current.map((sample) =>
          cancelled && sample.status === "queued" ? { ...sample, status: "cancelled" } : sample,
        ));
        setWasCancelled(cancelled);
        setCancelAfterCurrent(false);
        setCurrentFileName(null);
        setIsProcessing(false);
      }
      runningRef.current = false;
    }
  };

  const completedCount = samples.filter((sample) => sample.status === "success" || sample.status === "failed").length;
  const successfulCount = samples.filter((sample) => sample.status === "success").length;
  const failedCount = samples.filter((sample) => sample.status === "failed").length;
  const progressPercentage = samples.length === 0 ? 0 : Math.round((completedCount / samples.length) * 100);

  return {
    samples,
    selectionErrors,
    isProcessing,
    currentFileName,
    cancelAfterCurrent,
    wasCancelled,
    selectedSampleId,
    completedCount,
    successfulCount,
    failedCount,
    progressPercentage,
    addFiles,
    removeFile,
    clearAll,
    selectSample,
    run,
    cancel,
  };
}
