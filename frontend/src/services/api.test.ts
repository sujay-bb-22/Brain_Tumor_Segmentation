import { describe, expect, it } from "vitest";
import { createPredictionFormData } from "./api";
import type { Modality, ModalityFiles, UploadedModality } from "../types/analysis";
import { validateDatasetFile } from "../hooks/useDatasetAnalysis";
import { validateSingleImageFile } from "../hooks/useSingleImageAnalysis";

const modalities: Modality[] = ["FLAIR", "T1", "T1ce", "T2"];

function readyFiles(): ModalityFiles {
  const files = {} as ModalityFiles;
  for (const modality of modalities) {
    const file = new File([new Uint8Array([1, 2, 3])], `${modality}.png`, { type: "image/png" });
    const entry: UploadedModality = {
      id: modality,
      file,
      previewUrl: null,
      width: 240,
      height: 240,
      status: "ready",
      error: null,
      previewUnavailable: false,
    };
    files[modality] = entry;
  }
  return files;
}

describe("single HDF5 dataset validation", () => {
  it("accepts an HDF5 file", () => {
    const file = new File([new Uint8Array([1])], "patient.h5", { type: "application/x-hdf5" });
    expect(validateDatasetFile(file)).toBeNull();
  });

  it("rejects unsupported file types", () => {
    const file = new File([new Uint8Array([1])], "patient.npy", { type: "application/octet-stream" });
    expect(validateDatasetFile(file)).toBe("Choose a BraTS-style HDF5 (.h5) dataset file.");
  });

  it("rejects empty files", () => {
    const file = new File([], "patient.h5", { type: "application/x-hdf5" });
    expect(validateDatasetFile(file)).toBe("This file is empty.");
  });
});

describe("single JPEG PNG image validation", () => {
  it("accepts JPG JPEG and PNG files", () => {
    expect(validateSingleImageFile(new File([new Uint8Array([1])], "scan.jpg", { type: "image/jpeg" }))).toBeNull();
    expect(validateSingleImageFile(new File([new Uint8Array([1])], "scan.jpeg", { type: "image/jpeg" }))).toBeNull();
    expect(validateSingleImageFile(new File([new Uint8Array([1])], "scan.png", { type: "image/png" }))).toBeNull();
  });

  it("rejects unsupported image formats", () => {
    const file = new File([new Uint8Array([1])], "scan.bmp", { type: "image/bmp" });
    expect(validateSingleImageFile(file)).toBe("Choose a JPG, JPEG, or PNG image.");
  });

  it("rejects empty image files", () => {
    const file = new File([], "scan.png", { type: "image/png" });
    expect(validateSingleImageFile(file)).toBe("This file is empty.");
  });
});

describe("prediction multipart contract", () => {
  it("sends all backend field names and the alignment attestation", () => {
    const body = createPredictionFormData(readyFiles());

    expect(Array.from(body.keys()).sort()).toEqual([
      "flair",
      "same_patient_slice_aligned",
      "t1",
      "t1ce",
      "t2",
    ]);
    expect((body.get("flair") as File).name).toBe("FLAIR.png");
    expect(body.get("same_patient_slice_aligned")).toBe("true");
  });

  it("refuses to build a request without every validated modality", () => {
    const files = readyFiles();
    files.T2 = null;

    expect(() => createPredictionFormData(files)).toThrow("A validated T2 image is required");
  });
});
