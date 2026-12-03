export const MODALITIES = ["FLAIR", "T1", "T1ce", "T2"] as const;

export type Modality = (typeof MODALITIES)[number];
export type FileValidationStatus = "checking" | "ready" | "error";

export interface UploadedModality {
  id: string;
  file: File;
  previewUrl: string | null;
  width: number | null;
  height: number | null;
  status: FileValidationStatus;
  error: string | null;
  previewUnavailable: boolean;
}

export type ModalityFiles = Record<Modality, UploadedModality | null>;

export const EMPTY_MODALITY_FILES: ModalityFiles = {
  FLAIR: null,
  T1: null,
  T1ce: null,
  T2: null,
};
