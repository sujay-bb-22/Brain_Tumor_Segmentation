"""Segmentation API routes and response schema."""

from __future__ import annotations

import base64
import io
import logging
from typing import Annotated

import cv2
import h5py
import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, ConfigDict, Field

from ..core.config import Settings
from ..inference import PredictionResult, predict
from ..model_loader import ModelManager, ModelUnavailableError
from ..preprocessing import (
    ImageValidationError,
    preprocess_hdf5_image,
    preprocess_modalities,
)

logger = logging.getLogger(__name__)


class PredictionResponse(BaseModel):
    model_config = ConfigDict(title="Segmentation prediction")

    prediction_status: str = Field(description="Completed prediction status.")
    tumor_detected: bool = Field(description="Whether any pixels exceeded the configured threshold.")
    tumor_pixel_count: int = Field(description="Number of positive pixels in the 240 x 240 mask.")
    tumor_percentage: float = Field(description="Positive pixel percentage of this 2D slice.")
    tumor_area_percentage: float = Field(
        description="2D pixel-area percentage; not a physical or clinical volume measurement."
    )
    inference_duration_ms: float = Field(description="Model execution time in milliseconds.")
    binary_mask_base64: str = Field(description="PNG-encoded binary mask, base64 encoded.")
    original_mri_base64: str = Field(
        description="PNG-encoded, resized grayscale FLAIR preview, base64 encoded."
    )
    segmentation_overlay_base64: str = Field(
        description="PNG-encoded FLAIR and predicted-mask overlay, base64 encoded."
    )
    probability_map_base64: str = Field(
        description="PNG-encoded probability heatmap, base64 encoded."
    )
    mri_modalities_base64: dict[str, str] = Field(
        default_factory=dict,
        description="Independently normalized PNG visualizations keyed by FLAIR, T1, T1ce, and T2.",
    )
    image_mime_type: str = Field(default="image/png", description="MIME type for returned images.")


class HDF5PredictionResponse(PredictionResponse):
    model_config = ConfigDict(title="HDF5 segmentation prediction")

    ground_truth_available: bool = Field(description="Whether a valid ground-truth mask was uploaded with the HDF5 file.")
    ground_truth_mask_base64: str | None = Field(default=None, description="Optional PNG-encoded ground-truth mask.")
    ground_truth_pixel_count: int | None = Field(default=None, description="Optional number of positive ground-truth pixels.")
    sample_dice: float | None = Field(default=None, description="Optional sample-level Dice coefficient.")
    sample_iou: float | None = Field(default=None, description="Optional sample-level intersection-over-union.")
    sample_precision: float | None = Field(default=None, description="Optional sample-level precision using zero_division=0.")
    sample_recall: float | None = Field(default=None, description="Optional sample-level recall using zero_division=0.")


def create_prediction_router(settings: Settings, model_manager: ModelManager) -> APIRouter:
    router = APIRouter()

    def prepare_raster_upload(image_upload: UploadFile, content: bytes, settings: Settings) -> tuple[bytes, np.ndarray, tuple[int, int], tuple[int, int], str]:
        filename = (image_upload.filename or "").lower()
        if not filename.endswith((".jpg", ".jpeg", ".png")):
            raise ImageValidationError("Unsupported image type; upload a JPG, JPEG, or PNG file.")
        if not content:
            raise ImageValidationError("Image file is empty.")

        try:
            with Image.open(io.BytesIO(content)) as probe:
                if probe.format not in {"JPEG", "PNG"}:
                    raise ImageValidationError("Unsupported image format; upload an actual JPEG or PNG file.")
                if getattr(probe, "n_frames", 1) != 1:
                    raise ImageValidationError("Image must contain exactly one frame.")
                original_width, original_height = probe.size
                if original_width < 1 or original_height < 1:
                    raise ImageValidationError("Image dimensions are invalid.")
                if original_width * original_height > settings.max_image_pixels:
                    raise ImageValidationError(
                        f"Image exceeds the {settings.max_image_pixels}-pixel limit."
                    )
                probe.verify()

            with Image.open(io.BytesIO(content)) as image:
                rgb_preview = np.asarray(image.convert("RGB"), dtype=np.uint8)
                grayscale = np.asarray(ImageOps.grayscale(image), dtype=np.uint8)
        except ImageValidationError:
            raise
        except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as exc:
            raise ImageValidationError("The uploaded file is not a readable JPEG or PNG image.") from exc

        if grayscale.size == 0:
            raise ImageValidationError("Image data is empty.")
        interpolation = cv2.INTER_AREA if original_width > 240 or original_height > 240 else cv2.INTER_LINEAR
        processed = cv2.resize(grayscale, (240, 240), interpolation=interpolation)
        if processed.shape != (240, 240):
            raise ImageValidationError("Processed image dimensions are invalid.")
        if not np.isfinite(processed.astype(np.float32)).all():
            raise ImageValidationError("Processed image contains invalid pixel data.")

        success, encoded = cv2.imencode(".png", processed)
        if not success:
            raise RuntimeError("Could not encode the processed image preview.")
        success_original, encoded_original = cv2.imencode(".png", cv2.cvtColor(rgb_preview, cv2.COLOR_RGB2BGR))
        if not success_original:
            raise RuntimeError("Could not encode the original image preview.")
        return (
            encoded.tobytes(),
            processed,
            (original_width, original_height),
            (240, 240),
            base64.b64encode(encoded_original.tobytes()).decode("ascii"),
        )

    def encode_binary_png(mask: np.ndarray) -> str:
        success, encoded = cv2.imencode(".png", (mask.astype(np.uint8) * 255))
        if not success:
            raise RuntimeError("Could not encode an HDF5 mask visualization.")
        return base64.b64encode(encoded.tobytes()).decode("ascii")

    def binary_ground_truth(mask: np.ndarray) -> np.ndarray:
        if not np.issubdtype(mask.dtype, np.number):
            raise ImageValidationError("HDF5 mask data must contain numeric values.")
        mask_array = np.asarray(mask)
        if mask_array.size == 0:
            raise ImageValidationError("HDF5 mask dataset is empty.")
        if not np.isfinite(mask_array).all():
            raise ImageValidationError("HDF5 mask contains NaN or infinity values.")

        if mask_array.shape == (240, 240):
            binary = mask_array > 0
        elif mask_array.shape == (240, 240, 1):
            binary = mask_array[:, :, 0] > 0
        elif mask_array.shape == (240, 240, 3):
            binary = np.any(mask_array > 0, axis=-1)
        else:
            raise ImageValidationError(
                "HDF5 mask dimensions must be (240, 240), (240, 240, 1), "
                f"or (240, 240, 3); received {mask_array.shape}."
            )
        return binary.astype(np.uint8)

    @router.post("/api/image/prepare", summary="Preprocess one JPEG or PNG MRI image", tags=["segmentation"])
    async def prepare_image(image: Annotated[UploadFile, File(description="JPEG or PNG image.")]) -> dict[str, object]:
        content = await image.read(settings.max_upload_bytes + 1)
        await image.close()
        if len(content) > settings.max_upload_bytes:
            raise HTTPException(status_code=413, detail="Image exceeds the configured upload limit.")
        try:
            processed_png, processed, original_size, processed_size, original_base64 = prepare_raster_upload(image, content, settings)
        except ImageValidationError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

        return {
            "processing_status": "ready",
            "input_format": "jpeg_png",
            "original_filename": image.filename,
            "original_dimensions": {"width": original_size[0], "height": original_size[1]},
            "processed_dimensions": {"width": processed_size[0], "height": processed_size[1]},
            "processed_image_base64": base64.b64encode(processed_png).decode("ascii"),
            "original_image_base64": original_base64,
            "image_mime_type": "image/png",
            "four_modality_compatible": False,
            "prediction_status": "not_available",
            "message": "Image preprocessing completed. This single image cannot produce a valid four-modality tumor segmentation prediction.",
        }

    @router.post("/api/image/convert-h5", summary="Convert one JPEG or PNG image to one-channel HDF5", tags=["segmentation"])
    async def convert_image_h5(image: Annotated[UploadFile, File(description="JPEG or PNG image.")]):
        content = await image.read(settings.max_upload_bytes + 1)
        await image.close()
        if len(content) > settings.max_upload_bytes:
            raise HTTPException(status_code=413, detail="Image exceeds the configured upload limit.")
        try:
            _, processed, original_size, processed_size, _ = prepare_raster_upload(image, content, settings)
            hdf5_buffer = io.BytesIO()
            with h5py.File(hdf5_buffer, "w") as hdf5:
                image_dataset = hdf5.create_dataset("image", data=processed[:, :, None], dtype="float32")
                image_dataset.attrs["channel_count"] = 1
                hdf5.attrs["original_filename"] = image.filename or "unknown"
                hdf5.attrs["original_width"] = original_size[0]
                hdf5.attrs["original_height"] = original_size[1]
                hdf5.attrs["processed_width"] = processed_size[0]
                hdf5.attrs["processed_height"] = processed_size[1]
                hdf5.attrs["four_modality_compatible"] = False
                hdf5.attrs["conversion_note"] = "Single-image preprocessing format only; do not duplicate channels or present as four-modality compatible."
        except ImageValidationError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

        hdf5_buffer.seek(0)
        return StreamingResponse(
            hdf5_buffer,
            media_type="application/x-hdf5",
            headers={"Content-Disposition": 'attachment; filename="processed_mri_image.h5"'},
        )

    @router.post(
        "/api/dataset/prepare",
        summary="Validate and prepare one HDF5 MRI dataset",
        tags=["segmentation"],
    )
    async def prepare_dataset(dataset: Annotated[UploadFile, File(description="BraTS-style HDF5 dataset.")]) -> dict[str, object]:
        if not dataset.filename:
            raise HTTPException(status_code=422, detail="Dataset filename is required.")
        if not dataset.filename.lower().endswith(".h5"):
            raise HTTPException(status_code=400, detail="Unsupported dataset type; upload a .h5 HDF5 file.")

        content = await dataset.read(settings.max_upload_bytes + 1)
        await dataset.close()
        if len(content) > settings.max_upload_bytes:
            raise HTTPException(status_code=413, detail="Dataset exceeds the configured upload limit.")
        if not content:
            raise HTTPException(status_code=400, detail="HDF5 dataset is empty.")

        try:
            import tempfile
            from pathlib import Path
            with tempfile.TemporaryDirectory() as directory:
                temporary_path = Path(directory) / "dataset.h5"
                temporary_path.write_bytes(content)
                with h5py.File(temporary_path, "r") as hdf5:
                    if "image" not in hdf5:
                        raise ImageValidationError("HDF5 dataset is missing the required 'image' key.")
                    image = hdf5["image"]
                    if not isinstance(image, h5py.Dataset):
                        raise ImageValidationError("HDF5 'image' key must contain a dataset.")
                    if image.size == 0:
                        raise ImageValidationError("HDF5 image data is empty.")
                    if image.size > settings.max_image_pixels:
                        raise ImageValidationError(
                            f"HDF5 image exceeds the {settings.max_image_pixels}-pixel limit."
                        )
                    preprocessed = preprocess_hdf5_image(np.asarray(image), settings)
        except ImageValidationError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        except (OSError, ValueError) as exc:
            raise HTTPException(status_code=400, detail="The uploaded file is not a readable HDF5 dataset.") from exc

        return {
            "preparation_status": "ready",
            "dataset_format": "hdf5",
            "input_shape": list(preprocessed.tensor.shape),
            "channel_order": ["FLAIR", "T1", "T1ce", "T2"],
            "channel_order_verified": True,
            "mask_used": False,
            "prediction_status": "prepared_not_inferred",
            "message": "Dataset image and channel dimensions are valid; no mask or tumor prediction was generated.",
        }

    @router.post(
        "/api/predict/hdf5",
        response_model=HDF5PredictionResponse,
        summary="Run actual U-Net inference for one BraTS-style HDF5 sample",
        tags=["segmentation"],
    )
    async def predict_hdf5(
        dataset: Annotated[UploadFile, File(description="BraTS-style HDF5 (.h5) sample.")],
    ) -> dict[str, object]:
        filename = (dataset.filename or "").lower()
        if not filename.endswith(".h5"):
            await dataset.close()
            raise HTTPException(status_code=400, detail="Unsupported dataset type; upload a .h5 HDF5 file.")

        content = await dataset.read(settings.max_upload_bytes + 1)
        await dataset.close()
        if not content:
            raise HTTPException(status_code=400, detail="HDF5 dataset is empty.")
        if len(content) > settings.max_upload_bytes:
            raise HTTPException(status_code=413, detail="HDF5 dataset exceeds the configured upload limit.")

        try:
            with io.BytesIO(content) as buffer:
                with h5py.File(buffer, "r") as hdf5:
                    if "image" not in hdf5:
                        raise ImageValidationError("HDF5 dataset is missing the required 'image' key.")
                    image_dataset = hdf5["image"]
                    if not isinstance(image_dataset, h5py.Dataset):
                        raise ImageValidationError("HDF5 'image' key must contain a dataset.")
                    image = np.asarray(image_dataset)

                    ground_truth = None
                    if "mask" in hdf5:
                        mask_dataset = hdf5["mask"]
                        if not isinstance(mask_dataset, h5py.Dataset):
                            raise ImageValidationError("HDF5 'mask' key must contain a dataset.")
                        ground_truth = binary_ground_truth(np.asarray(mask_dataset))

            preprocessed = preprocess_hdf5_image(image, settings)
            result = predict(preprocessed, model_manager, settings)
        except ImageValidationError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        except ModelUnavailableError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        except (OSError, ValueError) as exc:
            raise HTTPException(status_code=400, detail="The uploaded file is not a readable HDF5 dataset.") from exc
        except Exception:
            logger.exception("Direct HDF5 segmentation inference failed.")
            raise HTTPException(status_code=500, detail="Inference failed; no segmentation result was returned.")

        prediction_mask = np.frombuffer(
            __import__("base64").b64decode(result.binary_mask_base64), dtype=np.uint8
        )
        # Decode defensively to recover the actual binary mask used for metrics.
        prediction_image = cv2.imdecode(prediction_mask, cv2.IMREAD_GRAYSCALE)
        if prediction_image is None or prediction_image.shape != (240, 240):
            raise HTTPException(status_code=500, detail="Inference returned an invalid mask visualization.")
        prediction_binary = (prediction_image > 127).astype(np.uint8)

        response: dict[str, object] = dict(result.__dict__)
        response["prediction_status"] = "success"
        response["ground_truth_available"] = ground_truth is not None
        response["ground_truth_mask_base64"] = None
        response["ground_truth_pixel_count"] = None
        response["sample_dice"] = None
        response["sample_iou"] = None
        response["sample_precision"] = None
        response["sample_recall"] = None

        if ground_truth is not None:
            intersection = int(np.logical_and(prediction_binary, ground_truth).sum())
            prediction_count = int(prediction_binary.sum())
            ground_truth_count = int(ground_truth.sum())
            false_positive = int(np.logical_and(prediction_binary == 1, ground_truth == 0).sum())
            false_negative = int(np.logical_and(prediction_binary == 0, ground_truth == 1).sum())
            union = prediction_count + ground_truth_count - intersection
            denominator = prediction_count + ground_truth_count

            if denominator == 0:
                sample_dice = 1.0
                sample_iou = 1.0 if union == 0 else 0.0
            else:
                sample_dice = (2.0 * intersection) / denominator
                sample_iou = intersection / union if union > 0 else 0.0

            response["ground_truth_mask_base64"] = encode_binary_png(ground_truth)
            response["ground_truth_pixel_count"] = ground_truth_count
            response["sample_dice"] = float(sample_dice)
            response["sample_iou"] = float(sample_iou)
            response["sample_precision"] = (
                float(intersection / (intersection + false_positive))
                if intersection + false_positive > 0
                else 0.0
            )
            response["sample_recall"] = (
                float(intersection / (intersection + false_negative))
                if intersection + false_negative > 0
                else 0.0
            )

        return response

    @router.post(
        "/api/predict",
        response_model=PredictionResponse,
        summary="Segment one aligned four-modality MRI slice",
        description=(
            "Upload FLAIR, T1, T1ce, and T2 images from the same patient and same "
            "spatially aligned slice. Supported raster formats: PNG, JPEG, BMP, TIFF. "
            "All images must have identical source dimensions. The alignment checkbox "
            "is an uploader attestation; image files alone cannot prove patient/slice identity "
            "or spatial registration. Each image is limited by MAX_UPLOAD_BYTES."
        ),
        responses={
            400: {"description": "Unreadable, unsupported, or inconsistent image input."},
            413: {"description": "Request or image exceeds the configured size limit."},
            422: {"description": "Missing upload or missing alignment attestation."},
            503: {"description": "Model checkpoint or verified model contract is unavailable."},
        },
        tags=["segmentation"],
    )
    async def create_prediction(
        flair: Annotated[UploadFile, File(description="FLAIR slice image.")],
        t1: Annotated[UploadFile, File(description="T1 slice image.")],
        t1ce: Annotated[UploadFile, File(description="T1ce slice image.")],
        t2: Annotated[UploadFile, File(description="T2 slice image.")],
        same_patient_slice_aligned: Annotated[
            bool,
            Form(
                description=(
                    "Confirm these four inputs are from the same patient and slice "
                    "and are spatially aligned. This is an uploader attestation."
                )
            ),
        ],
    ) -> PredictionResponse:
        uploads = {"FLAIR": flair, "T1": t1, "T1ce": t1ce, "T2": t2}
        if not same_patient_slice_aligned:
            for upload in uploads.values():
                await upload.close()
            raise HTTPException(
                status_code=422,
                detail="Confirm that all four modalities are from the same aligned patient slice.",
            )

        contents: dict[str, bytes] = {}
        try:
            for modality, upload in uploads.items():
                content = await upload.read(settings.max_upload_bytes + 1)
                if len(content) > settings.max_upload_bytes:
                    raise HTTPException(
                        status_code=413,
                        detail=f"{modality} exceeds the per-image upload size limit.",
                    )
                contents[modality] = content
        finally:
            for upload in uploads.values():
                await upload.close()

        try:
            preprocessed = preprocess_modalities(contents, settings)
        except ImageValidationError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

        try:
            result: PredictionResult = predict(preprocessed, model_manager, settings)
        except ModelUnavailableError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        except Exception as exc:
            logger.exception("Segmentation inference failed.")
            raise HTTPException(
                status_code=500,
                detail="Inference failed; no segmentation result was returned.",
            ) from exc

        return PredictionResponse(prediction_status="success", **result.__dict__)

    return router