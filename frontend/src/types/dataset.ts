export type DatasetValidationStatus = "checking" | "ready" | "error";

export interface DatasetUpload {
  id: string;
  file: File;
  status: DatasetValidationStatus;
  error: string | null;
}

export interface DatasetPreparationResult {
  preparation_status: "ready";
  dataset_format: "hdf5";
  input_shape: number[];
  channel_order: string[];
  channel_order_verified: boolean;
  mask_used: boolean;
  prediction_status: "model_not_available";
  message: string;
}
