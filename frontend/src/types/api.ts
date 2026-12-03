export type ModelStatus =
  | "not_initialized"
  | "disabled"
  | "unavailable"
  | "failed"
  | "unverified"
  | "ready"
  | string;

export interface HealthResponse {
  api_status: string;
  model_status: ModelStatus;
  device: string;
  checkpoint_available: boolean;
  architecture_compatibility_status: string;
  strict_load_succeeded: boolean;
  error: string | null;
}

export interface PredictionImages {
  original: string;
  mask: string;
  overlay: string;
  probability: string;
  modalities?: Record<string, string>;
  groundTruth?: string;
}

export interface PredictionResponse {
  prediction_status: string;
  tumor_detected: boolean;
  tumor_pixel_count: number;
  tumor_percentage: number;
  tumor_area_percentage: number;
  inference_duration_ms: number;
  binary_mask_base64: string;
  original_mri_base64: string;
  segmentation_overlay_base64: string;
  probability_map_base64: string;
  mri_modalities_base64?: Record<string, string>;
  ground_truth_available?: boolean;
  ground_truth_mask_base64?: string | null;
  ground_truth_pixel_count?: number | null;
  sample_dice?: number | null;
  sample_iou?: number | null;
  sample_precision?: number | null;
  sample_recall?: number | null;
  image_mime_type: string;
}

export interface PredictionResult extends PredictionResponse {
  images: PredictionImages;
}
