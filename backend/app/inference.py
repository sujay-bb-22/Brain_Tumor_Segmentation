"""Run verified model inference and create API-ready visualizations."""

from __future__ import annotations

import base64
import time
from dataclasses import dataclass

import cv2
import numpy as np
import torch

from .core.config import Settings
from .model_loader import ModelManager, ModelUnavailableError
from .preprocessing import INPUT_HEIGHT, INPUT_WIDTH, PreprocessedInput


@dataclass(frozen=True)
class PredictionResult:
    tumor_detected: bool
    tumor_pixel_count: int
    tumor_percentage: float
    tumor_area_percentage: float
    inference_duration_ms: float
    binary_mask_base64: str
    original_mri_base64: str
    segmentation_overlay_base64: str
    probability_map_base64: str
    mri_modalities_base64: dict[str, str] | None = None
    image_mime_type: str = "image/png"


def _encode_png(image: np.ndarray) -> str:
    success, encoded = cv2.imencode(".png", image)
    if not success:
        raise RuntimeError("Could not encode a prediction visualization.")
    return base64.b64encode(encoded.tobytes()).decode("ascii")


def _make_visualizations(
    flair_preview: np.ndarray,
    binary_mask: np.ndarray,
    probabilities: np.ndarray,
) -> tuple[str, str, str, str]:
    mask_image = (binary_mask.astype(np.uint8) * 255)
    heatmap = cv2.applyColorMap(
        np.clip(probabilities * 255.0, 0, 255).astype(np.uint8),
        cv2.COLORMAP_JET,
    )
    base_bgr = cv2.cvtColor(flair_preview, cv2.COLOR_GRAY2BGR)
    overlay = base_bgr.copy()
    tumor_pixels = binary_mask.astype(bool)
    if tumor_pixels.any():
        overlay[tumor_pixels] = cv2.addWeighted(
            base_bgr[tumor_pixels], 0.55, heatmap[tumor_pixels], 0.45, 0
        )

    return (
        _encode_png(mask_image),
        _encode_png(flair_preview),
        _encode_png(overlay),
        _encode_png(heatmap),
    )


def predict(
    preprocessed: PreprocessedInput,
    manager: ModelManager,
    settings: Settings,
) -> PredictionResult:
    if settings.model_threshold is None:
        raise ModelUnavailableError("MODEL_THRESHOLD is not configured.")
    if preprocessed.tensor.shape != (1, 4, INPUT_HEIGHT, INPUT_WIDTH):
        raise ValueError("Inference input must have shape (1, 4, 240, 240).")

    model, device = manager.require_ready()
    input_tensor = preprocessed.tensor.to(device)
    if device.type == "cuda":
        torch.cuda.synchronize(device)
    start = time.perf_counter()
    with torch.inference_mode():
        output = model(input_tensor)
    if device.type == "cuda":
        torch.cuda.synchronize(device)
    duration_ms = (time.perf_counter() - start) * 1000.0

    if output.shape != (1, 1, INPUT_HEIGHT, INPUT_WIDTH):
        raise RuntimeError(
            f"Model returned {tuple(output.shape)}; expected (1, 1, 240, 240)."
        )
    probability_tensor = torch.sigmoid(output) if settings.model_output_is_logits else output
    probability_tensor = probability_tensor.clamp(0.0, 1.0)
    probabilities = probability_tensor[0, 0].detach().cpu().numpy().astype(np.float32)
    if not np.isfinite(probabilities).all():
        raise RuntimeError("Model produced non-finite probability values.")

    binary_mask = probabilities >= settings.model_threshold
    pixel_count = int(np.count_nonzero(binary_mask))
    total_pixels = INPUT_HEIGHT * INPUT_WIDTH
    percentage = (pixel_count / total_pixels) * 100.0
    mask_b64, original_b64, overlay_b64, probability_b64 = _make_visualizations(
        preprocessed.flair_preview,
        binary_mask,
        probabilities,
    )
    modality_images = {
        name: _encode_png(preprocessed.modality_previews[name])
        for name in ("FLAIR", "T1", "T1ce", "T2")
    }
    return PredictionResult(
        tumor_detected=pixel_count > 0,
        tumor_pixel_count=pixel_count,
        tumor_percentage=percentage,
        tumor_area_percentage=percentage,
        inference_duration_ms=duration_ms,
        binary_mask_base64=mask_b64,
        original_mri_base64=original_b64,
        segmentation_overlay_base64=overlay_b64,
        probability_map_base64=probability_b64,
        mri_modalities_base64=modality_images,
    )
