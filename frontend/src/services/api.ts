import axios from "axios";
import type {
  HealthResponse,
  PredictionImages,
  PredictionResponse,
  PredictionResult,
} from "../types/api";
import type { Modality, ModalityFiles } from "../types/analysis";
import type { DatasetPreparationResult } from "../types/dataset";
import type { ImageProcessingResult } from "../types/image";

const configuredApiUrl = typeof import.meta.env.VITE_API_URL === "string"
  ? import.meta.env.VITE_API_URL.trim()
  : "";

export const API_BASE_URL = configuredApiUrl
  ? configuredApiUrl.replace(/\/$/, "")
  : import.meta.env.DEV
    ? "http://localhost:8000"
    : "";

export class ApiError extends Error {
  status: number | null;
  code: "offline" | "http" | "invalid_response" | "aborted";

  constructor(
    message: string,
    code: ApiError["code"],
    status: number | null = null,
  ) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

async function readError(response: Response): Promise<string> {
  try {
    const payload: unknown = await response.json();
    if (typeof payload === "object" && payload !== null && "detail" in payload) {
      const detail = payload.detail;
      if (typeof detail === "string") return detail;
      if (Array.isArray(detail)) {
        const messages = detail.flatMap((item) => {
          if (typeof item === "string") return [item];
          if (typeof item === "object" && item !== null && "msg" in item && typeof item.msg === "string") {
            return [item.msg];
          }
          return [];
        });
        if (messages.length > 0) return messages.join(" ");
      }
    }
  } catch {
    // Fall through to the status-based message.
  }
  return `The API returned HTTP ${response.status}.`;
}

function parseHealth(payload: unknown): HealthResponse {
  if (typeof payload !== "object" || payload === null) {
    throw new ApiError("The API returned an unreadable health response.", "invalid_response");
  }
  const health = payload as Partial<HealthResponse>;
  if (
    typeof health.api_status !== "string" ||
    typeof health.model_status !== "string" ||
    typeof health.device !== "string" ||
    typeof health.checkpoint_available !== "boolean" ||
    typeof health.architecture_compatibility_status !== "string" ||
    typeof health.strict_load_succeeded !== "boolean" ||
    (health.error !== null && typeof health.error !== "string")
  ) {
    throw new ApiError("The API returned an unreadable health response.", "invalid_response");
  }
  return health as HealthResponse;
}

export async function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/health`, { signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiError("The health request was cancelled.", "aborted");
    }
    throw new ApiError("Cannot reach the segmentation API.", "offline");
  }

  if (!response.ok) {
    throw new ApiError(await readError(response), "http", response.status);
  }

  try {
    return parseHealth(await response.json());
  } catch {
    throw new ApiError("The API returned an unreadable health response.", "invalid_response");
  }
}

function imageDataUrl(base64: string, mimeType: string): string {
  return `data:${mimeType};base64,${base64}`;
}

function parsePrediction(payload: unknown): PredictionResult {
  if (typeof payload !== "object" || payload === null) {
    throw new ApiError("The API response did not match the prediction contract.", "invalid_response");
  }
  const response = payload as Partial<PredictionResponse>;
  const requiredStrings = [
    response.binary_mask_base64,
    response.original_mri_base64,
    response.segmentation_overlay_base64,
    response.probability_map_base64,
  ];
  const numericValues = [
    response.tumor_pixel_count,
    response.tumor_percentage,
    response.tumor_area_percentage,
    response.inference_duration_ms,
  ];
  const optionalSampleMetrics = [
    response.sample_dice,
    response.sample_iou,
    response.sample_precision,
    response.sample_recall,
  ];
  if (
    response.prediction_status !== "success" ||
    requiredStrings.some((value) => typeof value !== "string" || value.length === 0) ||
    typeof response.tumor_detected !== "boolean" ||
    !Number.isInteger(response.tumor_pixel_count) ||
    response.tumor_pixel_count! < 0 ||
    response.tumor_pixel_count! > 240 * 240 ||
    numericValues.some((value) => typeof value !== "number" || !Number.isFinite(value)) ||
    optionalSampleMetrics.some(
      (value) => value !== undefined && value !== null && (typeof value !== "number" || !Number.isFinite(value)),
    )
  ) {
    throw new ApiError("The API response did not match the prediction contract.", "invalid_response");
  }

  const mimeType = response.image_mime_type || "image/png";
  if (!/^image\/[a-z0-9.+-]+$/i.test(mimeType)) {
    throw new ApiError("The API response did not match the prediction contract.", "invalid_response");
  }
  const images: PredictionImages = {
    original: imageDataUrl(response.original_mri_base64!, mimeType),
    mask: imageDataUrl(response.binary_mask_base64!, mimeType),
    overlay: imageDataUrl(response.segmentation_overlay_base64!, mimeType),
    probability: imageDataUrl(response.probability_map_base64!, mimeType),
  };
  if (response.mri_modalities_base64) {
    images.modalities = Object.fromEntries(
      Object.entries(response.mri_modalities_base64).map(([name, base64]) => [
        name,
        imageDataUrl(base64, mimeType),
      ]),
    );
  }
  if (response.ground_truth_available && response.ground_truth_mask_base64) {
    images.groundTruth = imageDataUrl(response.ground_truth_mask_base64, mimeType);
  }
  return { ...(response as PredictionResponse), images };
}

export function submitImagePreparation(
  file: File,
  signal: AbortSignal,
  onProgress: (progress: number | null) => void,
): Promise<ImageProcessingResult> {
  if (signal.aborted) {
    return Promise.reject(new ApiError("Image upload was cancelled.", "aborted"));
  }
  const formData = new FormData();
  formData.append("image", file, file.name);

  return axios
    .post<ImageProcessingResult>(`${API_BASE_URL}/api/image/prepare`, formData, {
      signal,
      timeout: 120_000,
      onUploadProgress: (event) => {
        onProgress(event.total ? Math.round((event.loaded / event.total) * 100) : null);
      },
    })
    .then(({ data }) => {
      if (
        data.processing_status !== "ready" ||
        data.four_modality_compatible !== false ||
        data.prediction_status !== "not_available" ||
        data.processed_dimensions.width !== 240 ||
        data.processed_dimensions.height !== 240
      ) {
        throw new ApiError("The API response did not match the image processing contract.", "invalid_response");
      }
      return data;
    })
    .catch((error: unknown) => {
      if (error instanceof ApiError) throw error;
      if (axios.isCancel(error)) {
        throw new ApiError("Image upload was cancelled.", "aborted");
      }
      if (axios.isAxiosError(error)) {
        const status = error.response?.status ?? null;
        if (error.response) {
          const responseData: unknown = error.response.data;
          const detail =
            typeof responseData === "object" && responseData !== null && "detail" in responseData && typeof responseData.detail === "string"
              ? responseData.detail
              : `The API returned HTTP ${status}.`;
          throw new ApiError(detail, "http", status);
        }
        throw new ApiError("Cannot reach the segmentation API.", "offline");
      }
      throw error;
    });
}

export async function downloadSingleImageH5(
  file: File,
  signal: AbortSignal,
): Promise<void> {
  if (signal.aborted) throw new ApiError("HDF5 conversion was cancelled.", "aborted");
  const formData = new FormData();
  formData.append("image", file, file.name);
  try {
    const response = await axios.post(`${API_BASE_URL}/api/image/convert-h5`, formData, {
      signal,
      responseType: "blob",
      timeout: 120_000,
    });
    const url = URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = url;
    link.download = "processed_mri_image.h5";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  } catch (error: unknown) {
    if (axios.isCancel(error)) throw new ApiError("HDF5 conversion was cancelled.", "aborted");
    if (axios.isAxiosError(error) && error.response) {
      throw new ApiError("Image conversion failed.", "http", error.response.status);
    }
    throw new ApiError("Cannot reach the segmentation API.", "offline");
  }
}

export function submitDatasetPreparation(
  file: File,
  signal: AbortSignal,
  onProgress: (progress: number | null) => void,
): Promise<DatasetPreparationResult> {
  if (signal.aborted) {
    return Promise.reject(new ApiError("Dataset upload was cancelled.", "aborted"));
  }
  const formData = new FormData();
  formData.append("dataset", file, file.name);

  return axios
    .post<DatasetPreparationResult>(`${API_BASE_URL}/api/dataset/prepare`, formData, {
      signal,
      timeout: 120_000,
      onUploadProgress: (event) => {
        onProgress(event.total ? Math.round((event.loaded / event.total) * 100) : null);
      },
    })
    .then(({ data }) => {
      if (
        data.preparation_status !== "ready" ||
        data.dataset_format !== "hdf5" ||
        (data.prediction_status !== "model_not_available" && data.prediction_status !== "prepared_not_inferred") ||
        data.mask_used !== false ||
        !Array.isArray(data.input_shape) ||
        data.input_shape.join("x") !== "1x4x240x240"
      ) {
        throw new ApiError("The API response did not match the dataset preparation contract.", "invalid_response");
      }
      return data;
    })
    .catch((error: unknown) => {
      if (error instanceof ApiError) throw error;
      if (axios.isCancel(error)) {
        throw new ApiError("Dataset upload was cancelled.", "aborted");
      }
      if (axios.isAxiosError(error)) {
        const status = error.response?.status ?? null;
        if (error.response) {
          const responseData: unknown = error.response.data;
          const detail =
            typeof responseData === "object" &&
            responseData !== null &&
            "detail" in responseData &&
            typeof responseData.detail === "string"
              ? responseData.detail
              : `The API returned HTTP ${status}.`;
          throw new ApiError(detail, "http", status);
        }
        throw new ApiError("Cannot reach the segmentation API.", "offline");
      }
      throw error;
    });
}

export function submitHdf5Prediction(
  file: File,
  signal: AbortSignal,
  onProgress: (progress: number | null) => void,
): Promise<PredictionResult> {
  if (signal.aborted) {
    return Promise.reject(new ApiError("HDF5 prediction was cancelled.", "aborted"));
  }
  if (!file.name.toLowerCase().endsWith(".h5") && file.type !== "application/x-hdf5") {
    return Promise.reject(new ApiError("Choose a BraTS-style HDF5 (.h5) file.", "invalid_response"));
  }
  const formData = new FormData();
  formData.append("dataset", file, file.name);

  return axios
    .post<PredictionResponse>(`${API_BASE_URL}/api/predict/hdf5`, formData, {
      signal,
      timeout: 120_000,
      onUploadProgress: (event) => {
        onProgress(event.total ? Math.round((event.loaded / event.total) * 100) : null);
      },
    })
    .then(({ data }) => parsePrediction(data))
    .catch((error: unknown) => {
      if (error instanceof ApiError) throw error;
      if (axios.isCancel(error)) throw new ApiError("HDF5 prediction was cancelled.", "aborted");
      if (axios.isAxiosError(error)) {
        const status = error.response?.status ?? null;
        if (error.response) {
          const responseData: unknown = error.response.data;
          const detail =
            typeof responseData === "object" && responseData !== null && "detail" in responseData && typeof responseData.detail === "string"
              ? responseData.detail
              : `The API returned HTTP ${status}.`;
          throw new ApiError(detail, "http", status);
        }
        throw new ApiError("Cannot reach the segmentation API.", "offline");
      }
      throw error;
    });
}

export function createPredictionFormData(files: ModalityFiles): FormData {
  const formData = new FormData();
  const fieldNames: Record<Modality, string> = {
    FLAIR: "flair",
    T1: "t1",
    T1ce: "t1ce",
    T2: "t2",
  };

  for (const [modality, fieldName] of Object.entries(fieldNames) as [Modality, string][]) {
    const entry = files[modality];
    if (!entry || entry.status !== "ready") {
      throw new ApiError(`A validated ${modality} image is required.`, "invalid_response");
    }
    formData.append(fieldName, entry.file, entry.file.name);
  }
  formData.append("same_patient_slice_aligned", "true");
  return formData;
}

export function submitPrediction(
  files: ModalityFiles,
  signal: AbortSignal,
  onProgress: (progress: number | null) => void,
): Promise<PredictionResult> {
  if (signal.aborted) {
    return Promise.reject(new ApiError("Analysis was cancelled.", "aborted"));
  }
  const formData = createPredictionFormData(files);

  return axios
    .post<PredictionResponse>(`${API_BASE_URL}/api/predict`, formData, {
      signal,
      timeout: 120_000,
      onUploadProgress: (event) => {
        onProgress(event.total ? Math.round((event.loaded / event.total) * 100) : null);
      },
    })
    .then(({ data }) => parsePrediction(data))
    .catch((error: unknown) => {
      if (error instanceof ApiError) throw error;
      if (axios.isCancel(error)) {
        throw new ApiError("Analysis was cancelled.", "aborted");
      }
      if (axios.isAxiosError(error)) {
        const status = error.response?.status ?? null;
        if (error.response) {
          const responseData: unknown = error.response.data;
          const detail =
            typeof responseData === "object" &&
            responseData !== null &&
            "detail" in responseData &&
            typeof responseData.detail === "string"
              ? responseData.detail
              : `The API returned HTTP ${status}.`;
          throw new ApiError(detail, "http", status);
        }
        if (error.code === "ECONNABORTED") {
          throw new ApiError("The segmentation API request timed out.", "http");
        }
        throw new ApiError("Cannot reach the segmentation API.", "offline");
      }
      throw error;
    });
}
