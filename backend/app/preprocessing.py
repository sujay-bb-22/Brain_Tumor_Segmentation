"""Validate MRI slices and prepare four-channel tensors for the trained U-Net."""

from __future__ import annotations

from dataclasses import dataclass
from io import BytesIO
from typing import Mapping

import cv2
import numpy as np
import torch
from PIL import Image, ImageOps, UnidentifiedImageError

from .core.config import Settings

MODALITY_ORDER = ("FLAIR", "T1", "T1ce", "T2")
SUPPORTED_FORMATS = {"PNG", "JPEG", "BMP", "TIFF"}
INPUT_HEIGHT = 240
INPUT_WIDTH = 240


class ImageValidationError(ValueError):
    """Raised when an uploaded modality is invalid or inconsistent."""


@dataclass(frozen=True)
class PreprocessedInput:
    tensor: torch.Tensor
    flair_preview: np.ndarray
    modality_previews: Mapping[str, np.ndarray]


def _decode_grayscale(
    content: bytes,
    modality: str,
    max_image_pixels: int,
) -> np.ndarray:
    if not content:
        raise ImageValidationError(f"{modality} image is empty.")

    try:
        with Image.open(BytesIO(content)) as probe:
            if probe.format not in SUPPORTED_FORMATS:
                raise ImageValidationError(
                    f"{modality} format must be one of: PNG, JPEG, BMP, TIFF."
                )
            if getattr(probe, "n_frames", 1) != 1:
                raise ImageValidationError(f"{modality} must contain exactly one image frame.")
            width, height = probe.size
            if width < 1 or height < 1:
                raise ImageValidationError(f"{modality} image has invalid dimensions.")
            if width * height > max_image_pixels:
                raise ImageValidationError(
                    f"{modality} image exceeds the {max_image_pixels}-pixel limit."
                )
            probe.verify()

        with Image.open(BytesIO(content)) as image:
            grayscale = ImageOps.grayscale(image)
            pixels = np.asarray(grayscale, dtype=np.uint8)
    except ImageValidationError:
        raise
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as exc:
        raise ImageValidationError(f"{modality} is not a readable supported image.") from exc

    if pixels.ndim != 2 or pixels.size == 0:
        raise ImageValidationError(f"{modality} did not decode to a non-empty grayscale image.")
    return pixels


def normalize_mri_for_visualization(image: np.ndarray) -> np.ndarray:
    """Normalize one MRI channel for display without changing model input data."""
    if image.ndim != 2:
        raise ImageValidationError(
            f"MRI visualization channel must be two-dimensional; received {image.shape}."
        )
    if image.size == 0:
        raise ImageValidationError("MRI visualization channel is empty.")
    if not np.issubdtype(image.dtype, np.number):
        raise ImageValidationError("MRI visualization channel must contain numeric values.")

    values = np.asarray(image, dtype=np.float32).copy()
    finite = np.isfinite(values)
    if not finite.any():
        raise ImageValidationError("MRI visualization channel contains no finite intensity values.")

    finite_values = values[finite]
    low = float(np.percentile(finite_values, 1.0))
    high = float(np.percentile(finite_values, 99.0))
    if not np.isfinite(low) or not np.isfinite(high) or high <= low:
        constant_value = float(finite_values[0])
        result = np.full(values.shape, 128, dtype=np.uint8)
        if constant_value == 0:
            result.fill(0)
        return result

    values = np.where(finite, values, low)
    clipped = np.clip(values, low, high)
    scaled = (clipped - low) * (255.0 / (high - low))
    return np.clip(np.rint(scaled), 0, 255).astype(np.uint8)


def _normalize(image: np.ndarray, method: str) -> np.ndarray:
    values = image.astype(np.float32)
    if method == "none":
        return values
    if method == "minmax":
        low = float(values.min())
        high = float(values.max())
        if high <= low:
            return np.zeros_like(values, dtype=np.float32)
        return (values - low) / (high - low)
    if method == "zscore":
        mean = float(values.mean())
        standard_deviation = float(values.std())
        if standard_deviation <= 1e-8:
            return np.zeros_like(values, dtype=np.float32)
        return (values - mean) / standard_deviation
    raise ImageValidationError(f"Unsupported normalization method: {method}.")


def preprocess_modalities(
    images: Mapping[str, bytes], settings: Settings
) -> PreprocessedInput:
    """Return (1, 4, 240, 240), ordered FLAIR, T1, T1ce, T2.

    For the raster preview workflow, identical source images are resized to
    240 x 240 and stacked in FLAIR, T1, T1ce, T2 order. Raster uploads are not
    inferred unless all four registered modality slices are supplied.
    """
    if set(images) != set(MODALITY_ORDER):
        missing = [name for name in MODALITY_ORDER if name not in images]
        extra = sorted(set(images) - set(MODALITY_ORDER))
        details = []
        if missing:
            details.append(f"missing modalities: {', '.join(missing)}")
        if extra:
            details.append(f"unexpected modalities: {', '.join(extra)}")
        raise ImageValidationError("Invalid modality set (" + "; ".join(details) + ").")

    decoded = {
        name: _decode_grayscale(images[name], name, settings.max_image_pixels)
        for name in MODALITY_ORDER
    }
    original_shapes = {image.shape for image in decoded.values()}
    if len(original_shapes) != 1:
        dimensions = {name: f"{image.shape[1]}x{image.shape[0]}" for name, image in decoded.items()}
        raise ImageValidationError(
            "All modalities must have identical source dimensions; received "
            + ", ".join(f"{name}={size}" for name, size in dimensions.items())
            + "."
        )

    resized: dict[str, np.ndarray] = {}
    for name in MODALITY_ORDER:
        image = decoded[name]
        if image.shape != (INPUT_HEIGHT, INPUT_WIDTH):
            interpolation = (
                cv2.INTER_AREA
                if image.shape[0] > INPUT_HEIGHT or image.shape[1] > INPUT_WIDTH
                else cv2.INTER_LINEAR
            )
            image = cv2.resize(
                image,
                (INPUT_WIDTH, INPUT_HEIGHT),
                interpolation=interpolation,
            )
        resized[name] = image

    normalized = [
        _normalize(resized[name], settings.model_normalization)
        for name in MODALITY_ORDER
    ]
    stacked = np.stack(normalized, axis=0).astype(np.float32, copy=False)
    if stacked.shape != (4, INPUT_HEIGHT, INPUT_WIDTH) or not np.isfinite(stacked).all():
        raise ImageValidationError("Preprocessing produced invalid tensor values or dimensions.")

    modality_previews = {
        name: normalize_mri_for_visualization(resized[name])
        for name in MODALITY_ORDER
    }
    tensor = torch.from_numpy(stacked).unsqueeze(0)
    return PreprocessedInput(
        tensor=tensor,
        flair_preview=modality_previews["FLAIR"],
        modality_previews=modality_previews,
    )


def preprocess_hdf5_image(image: np.ndarray, settings: Settings) -> PreprocessedInput:
    """Validate a four-channel HDF5 image and create the existing model tensor.

    Notebook HDF5 handling transposes (240, 240, 4) to (4, 240, 240) without
    normalization. Channel positions 0-3 are FLAIR, T1, T1ce, and T2.
    """
    if image.ndim != 3:
        raise ImageValidationError(
            "HDF5 image must be three-dimensional with shape (240, 240, 4) or (4, 240, 240)."
        )

    if image.shape == (4, INPUT_HEIGHT, INPUT_WIDTH):
        channels_first = True
    elif image.shape == (INPUT_HEIGHT, INPUT_WIDTH, 4):
        channels_first = False
    else:
        raise ImageValidationError(
            f"HDF5 image dimensions must be (240, 240, 4) or (4, 240, 240); received {image.shape}."
        )

    array = np.asarray(image)
    if array.size == 0:
        raise ImageValidationError("HDF5 image data is empty.")
    if not np.issubdtype(array.dtype, np.number):
        raise ImageValidationError("HDF5 image data must contain numeric values.")
    array = array.astype(np.float32, copy=False)
    if not np.isfinite(array).all():
        raise ImageValidationError("HDF5 image contains NaN or infinity values.")

    channels = [array[index] for index in range(4)] if channels_first else [array[:, :, index] for index in range(4)]
    normalized = [_normalize(channel, settings.model_normalization) for channel in channels]
    stacked = np.stack(normalized, axis=0).astype(np.float32, copy=False)
    if stacked.shape != (4, INPUT_HEIGHT, INPUT_WIDTH):
        raise ImageValidationError("HDF5 preprocessing produced an invalid tensor shape.")

    modality_previews = {
        name: normalize_mri_for_visualization(channels[index])
        for index, name in enumerate(MODALITY_ORDER)
    }

    tensor = torch.from_numpy(stacked).unsqueeze(0)
    return PreprocessedInput(
        tensor=tensor,
        flair_preview=modality_previews["FLAIR"],
        modality_previews=modality_previews,
    )
