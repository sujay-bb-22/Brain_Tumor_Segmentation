export type ImageValidationStatus = "checking" | "ready" | "error";

export interface SingleImageUpload {
  id: string;
  file: File;
  previewUrl: string | null;
  status: ImageValidationStatus;
  error: string | null;
  width: number | null;
  height: number | null;
}

export interface ImageProcessingResult {
  processing_status: "ready";
  input_format: "jpeg_png";
  original_filename: string;
  original_dimensions: { width: number; height: number };
  processed_dimensions: { width: number; height: number };
  processed_image_base64: string;
  original_image_base64: string;
  image_mime_type: string;
  four_modality_compatible: false;
  prediction_status: "not_available";
  message: string;
}
