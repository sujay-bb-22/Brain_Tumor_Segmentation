import { useEffect, useRef, useState } from "react";
import { ApiError, downloadSingleImageH5, submitImagePreparation } from "../services/api";
import type { ImageProcessingResult, SingleImageUpload } from "../types/image";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 16_777_216;

export interface SingleImageAnalysisState {
  file: SingleImageUpload | null;
  isProcessing: boolean;
  isConverting: boolean;
  uploadProgress: number | null;
  result: ImageProcessingResult | null;
  error: string | null;
  selectFile: (file: File | null) => void;
  removeFile: () => void;
  process: () => Promise<void>;
  convertToH5: () => Promise<void>;
  reset: () => void;
}

export function validateSingleImageFile(file: File): string | null {
  if (file.size === 0) return "This file is empty.";
  if (file.size > MAX_FILE_BYTES) return "File exceeds the 10 MB limit.";
  if (!/\.(jpg|jpeg|png)$/i.test(file.name)) return "Choose a JPG, JPEG, or PNG image.";
  return null;
}

export function useSingleImageAnalysis(): SingleImageAnalysisState {
  const [file, setFile] = useState<SingleImageUpload | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isConverting, setIsConverting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [result, setResult] = useState<ImageProcessingResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => () => {
    controllerRef.current?.abort();
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);

  const removeFile = () => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = null;
    setFile(null);
    setIsProcessing(false);
    setIsConverting(false);
    setUploadProgress(null);
    setResult(null);
    setError(null);
  };

  const selectFile = (selected: File | null) => {
    if (!selected) return;
    removeFile();
    const previewUrl = URL.createObjectURL(selected);
    previewUrlRef.current = previewUrl;
    const initialError = validateSingleImageFile(selected);
    const entry: SingleImageUpload = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      file: selected,
      previewUrl,
      status: initialError ? "error" : "checking",
      error: initialError,
      width: null,
      height: null,
    };
    setFile(entry);

    if (!initialError) {
      void createImageBitmap(selected).then((bitmap) => {
        const { width, height } = bitmap;
        bitmap.close();
        setFile((current) => current?.id === entry.id
          ? width * height > MAX_IMAGE_PIXELS
            ? { ...entry, width, height, status: "error", error: "Image dimensions exceed the pixel limit." }
            : { ...entry, width, height, status: "ready", error: null }
          : current);
      }).catch(() => {
        setFile((current) => current?.id === entry.id
          ? { ...entry, status: "error", error: "The browser could not decode this image." }
          : current);
      });
    }
  };

  const process = async () => {
    if (isProcessing || !file || file.status !== "ready") return;
    setIsProcessing(true);
    setError(null);
    setResult(null);
    setUploadProgress(0);
    const controller = new AbortController();
    controllerRef.current = controller;
    try {
      const prepared = await submitImagePreparation(file.file, controller.signal, setUploadProgress);
      setResult(prepared);
      setUploadProgress(100);
    } catch (requestError) {
      if (!(requestError instanceof ApiError && requestError.code === "aborted")) {
        setError(requestError instanceof Error ? requestError.message : "Image processing failed.");
      }
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null;
      setIsProcessing(false);
    }
  };

  const convertToH5 = async () => {
    if (isConverting || !file || file.status !== "ready") return;
    setIsConverting(true);
    setError(null);
    const controller = new AbortController();
    controllerRef.current = controller;
    try {
      await downloadSingleImageH5(file.file, controller.signal);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "HDF5 conversion failed.");
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null;
      setIsConverting(false);
    }
  };

  return { file, isProcessing, isConverting, uploadProgress, result, error, selectFile, removeFile, process, convertToH5, reset: removeFile };
}
