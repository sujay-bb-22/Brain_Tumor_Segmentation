import { useEffect, useRef, useState } from "react";
import { ApiError, submitDatasetPreparation, submitHdf5Prediction } from "../services/api";
import type { DatasetPreparationResult, DatasetUpload } from "../types/dataset";
import type { PredictionResult } from "../types/api";

const MAX_FILE_BYTES = 10 * 1024 * 1024;

export function validateDatasetFile(file: File): string | null {
  if (file.size === 0) return "This file is empty.";
  if (file.size > MAX_FILE_BYTES) return "File exceeds the 10 MB limit.";
  if (!file.name.toLowerCase().endsWith(".h5") && file.type !== "application/x-hdf5") {
    return "Choose a BraTS-style HDF5 (.h5) dataset file.";
  }
  return null;
}

export interface DatasetAnalysisState {
  file: DatasetUpload | null;
  isPreparing: boolean;
  uploadProgress: number | null;
  result: DatasetPreparationResult | null;
  prediction: PredictionResult | null;
  isPredicting: boolean;
  error: string | null;
  selectFile: (file: File | null) => void;
  removeFile: () => void;
  prepare: () => Promise<void>;
  predict: () => Promise<void>;
  reset: () => void;
}

export function useDatasetAnalysis(): DatasetAnalysisState {
  const [file, setFile] = useState<DatasetUpload | null>(null);
  const [isPreparing, setIsPreparing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [result, setResult] = useState<DatasetPreparationResult | null>(null);
  const [prediction, setPrediction] = useState<PredictionResult | null>(null);
  const [isPredicting, setIsPredicting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestController = useRef<AbortController | null>(null);

  useEffect(() => () => requestController.current?.abort(), []);

  const selectFile = (selected: File | null) => {
    if (!selected) return;
    const validationError = validateDatasetFile(selected);
    if (validationError) {
      setFile({ id: `${Date.now()}`, file: selected, status: "error", error: validationError });
    } else {
      setFile({ id: `${Date.now()}`, file: selected, status: "ready", error: null });
    }
    setResult(null);
    setPrediction(null);
    setError(null);
  };

  const removeFile = () => {
    requestController.current?.abort();
    requestController.current = null;
    setFile(null);
    setIsPreparing(false);
    setUploadProgress(null);
    setResult(null);
    setPrediction(null);
    setIsPredicting(false);
    setError(null);
  };

  const prepare = async () => {
    if (isPreparing || !file || file.status !== "ready") return;
    setIsPreparing(true);
    setError(null);
    setResult(null);
    setUploadProgress(0);
    const controller = new AbortController();
    requestController.current = controller;

    try {
      const preparation = await submitDatasetPreparation(file.file, controller.signal, setUploadProgress);
      setResult(preparation);
      setUploadProgress(100);
    } catch (requestError) {
      if (!(requestError instanceof ApiError && requestError.code === "aborted")) {
        setError(requestError instanceof Error ? requestError.message : "Dataset preparation failed.");
      }
    } finally {
      if (requestController.current === controller) requestController.current = null;
      setIsPreparing(false);
    }
  };

  const predict = async () => {
    if (isPredicting || isPreparing || !file || file.status !== "ready") return;
    setIsPredicting(true);
    setError(null);
    setPrediction(null);
    setUploadProgress(0);
    const controller = new AbortController();
    requestController.current = controller;
    try {
      const response = await submitHdf5Prediction(file.file, controller.signal, setUploadProgress);
      setPrediction(response);
      setUploadProgress(100);
    } catch (requestError) {
      if (!(requestError instanceof ApiError && requestError.code === "aborted")) {
        setError(requestError instanceof Error ? requestError.message : "HDF5 prediction failed.");
      }
    } finally {
      if (requestController.current === controller) requestController.current = null;
      setIsPredicting(false);
    }
  };

  const reset = () => removeFile();

  return { file, isPreparing, uploadProgress, result, prediction, isPredicting, error, selectFile, removeFile, prepare, predict, reset };
}
