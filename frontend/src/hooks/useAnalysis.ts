import { useEffect, useRef, useState } from "react";
import { ApiError, submitPrediction } from "../services/api";
import {
  EMPTY_MODALITY_FILES,
  MODALITIES,
  type Modality,
  type ModalityFiles,
  type UploadedModality,
} from "../types/analysis";
import type { PredictionResult } from "../types/api";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 16_777_216;
const ACCEPTED_EXTENSIONS = /\.(png|jpe?g|bmp|tiff?)$/i;
const TIFF_EXTENSION = /\.tiff?$/i;

export interface AnalysisState {
  files: ModalityFiles;
  alignmentConfirmed: boolean;
  isAnalyzing: boolean;
  uploadProgress: number | null;
  result: PredictionResult | null;
  error: string | null;
  setAlignmentConfirmed: (confirmed: boolean) => void;
  selectFile: (modality: Modality, file: File | null) => void;
  removeFile: (modality: Modality) => void;
  analyze: () => Promise<void>;
  reset: () => void;
}

function fileError(file: File): string | null {
  if (file.size === 0) return "This file is empty.";
  if (file.size > MAX_FILE_BYTES) return "File exceeds the 10 MB limit.";
  if (!ACCEPTED_EXTENSIONS.test(file.name)) {
    return "Choose a PNG, JPEG, BMP, or TIFF image.";
  }
  return null;
}

function newEntry(file: File): UploadedModality {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    file,
    previewUrl: URL.createObjectURL(file),
    width: null,
    height: null,
    status: "checking",
    error: null,
    previewUnavailable: false,
  };
}

export function useAnalysis(): AnalysisState {
  const [files, setFiles] = useState<ModalityFiles>({ ...EMPTY_MODALITY_FILES });
  const [alignmentConfirmed, setAlignmentConfirmed] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const previewUrls = useRef(new Set<string>());
  const requestController = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      requestController.current?.abort();
      previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
      previewUrls.current.clear();
    },
    [],
  );

  const releasePreview = (entry: UploadedModality | null) => {
    if (entry?.previewUrl) {
      URL.revokeObjectURL(entry.previewUrl);
      previewUrls.current.delete(entry.previewUrl);
    }
  };

  const removeFile = (modality: Modality) => {
    setFiles((current) => {
      releasePreview(current[modality]);
      return { ...current, [modality]: null };
    });
    setAlignmentConfirmed(false);
    setError(null);
    setResult(null);
  };

  const selectFile = (modality: Modality, file: File | null) => {
    if (!file) return;
    const entry = newEntry(file);
    if (entry.previewUrl) previewUrls.current.add(entry.previewUrl);
    setFiles((current) => {
      releasePreview(current[modality]);
      return { ...current, [modality]: entry };
    });
    setAlignmentConfirmed(false);
    setError(null);
    setResult(null);

    const initialError = fileError(file);
    if (initialError) {
      setFiles((current) =>
        current[modality]?.id === entry.id
          ? { ...current, [modality]: { ...entry, status: "error", error: initialError } }
          : current,
      );
      return;
    }

    void createImageBitmap(file)
      .then((bitmap) => {
        const { width, height } = bitmap;
        bitmap.close();
        if (width * height > MAX_IMAGE_PIXELS) {
          setFiles((current) =>
            current[modality]?.id === entry.id
              ? {
                  ...current,
                  [modality]: {
                    ...entry,
                    width,
                    height,
                    status: "error",
                    error: "Image dimensions exceed the pixel limit.",
                  },
                }
              : current,
          );
          return;
        }
        setFiles((current) =>
          current[modality]?.id === entry.id
            ? { ...current, [modality]: { ...entry, width, height, status: "ready" } }
            : current,
        );
      })
      .catch(() => {
        if (TIFF_EXTENSION.test(file.name)) {
          setFiles((current) =>
            current[modality]?.id === entry.id
              ? {
                  ...current,
                  [modality]: {
                    ...entry,
                    status: "ready",
                    previewUnavailable: true,
                  },
                }
              : current,
          );
          return;
        }
        setFiles((current) =>
          current[modality]?.id === entry.id
            ? { ...current, [modality]: { ...entry, status: "error", error: "The browser could not read this image." } }
            : current,
        );
      });
  };

  const analyze = async () => {
    if (isAnalyzing || !alignmentConfirmed) return;
    if (MODALITIES.some((modality) => files[modality]?.status !== "ready")) return;

    setIsAnalyzing(true);
    setError(null);
    setResult(null);
    setUploadProgress(0);
    const controller = new AbortController();
    requestController.current = controller;

    try {
      const prediction = await submitPrediction(files, controller.signal, setUploadProgress);
      setResult(prediction);
      setUploadProgress(100);
    } catch (requestError) {
      if (!(requestError instanceof ApiError && requestError.code === "aborted")) {
        setError(requestError instanceof Error ? requestError.message : "Analysis failed.");
      }
    } finally {
      if (requestController.current === controller) requestController.current = null;
      setIsAnalyzing(false);
    }
  };

  const reset = () => {
    requestController.current?.abort();
    requestController.current = null;
    setFiles((current) => {
      if (current.FLAIR) releasePreview(current.FLAIR);
      if (current.T1) releasePreview(current.T1);
      if (current.T1ce) releasePreview(current.T1ce);
      if (current.T2) releasePreview(current.T2);
      return { ...EMPTY_MODALITY_FILES };
    });
    setAlignmentConfirmed(false);
    setIsAnalyzing(false);
    setUploadProgress(null);
    setResult(null);
    setError(null);
  };

  return {
    files,
    alignmentConfirmed,
    isAnalyzing,
    uploadProgress,
    result,
    error,
    setAlignmentConfirmed,
    selectFile,
    removeFile,
    analyze,
    reset,
  };
}
