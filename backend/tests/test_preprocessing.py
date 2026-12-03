from __future__ import annotations

from io import BytesIO

import pytest
import torch
from PIL import Image

from backend.app.preprocessing import ImageValidationError, MODALITY_ORDER, preprocess_modalities
from backend.tests.conftest import png_bytes


def _png(value: int, size: tuple[int, int] = (32, 24)) -> bytes:
    buffer = BytesIO()
    Image.new("L", size, color=value).save(buffer, format="PNG")
    return buffer.getvalue()


def test_preprocessing_shape_dtype_and_channel_order(settings):
    values = {name: (index + 1) * 10 for index, name in enumerate(MODALITY_ORDER)}
    images = {name: _png(value) for name, value in values.items()}

    result = preprocess_modalities(images, settings)

    assert tuple(result.tensor.shape) == (1, 4, 240, 240)
    assert result.tensor.dtype == torch.float32
    assert result.flair_preview.shape == (240, 240)
    assert [float(result.tensor[0, index, 100, 100]) for index in range(4)] == [10, 20, 30, 40]


def test_rgb_image_is_converted_to_grayscale(settings):
    buffer = BytesIO()
    Image.new("RGB", (240, 240), color=(100, 100, 100)).save(buffer, format="PNG")
    images = {name: buffer.getvalue() for name in MODALITY_ORDER}

    result = preprocess_modalities(images, settings)

    assert tuple(result.tensor.shape) == (1, 4, 240, 240)
    assert result.flair_preview.ndim == 2


def test_mismatched_source_dimensions_are_rejected(settings):
    images = {name: _png(20) for name in MODALITY_ORDER}
    images["T2"] = _png(20, size=(31, 24))

    with pytest.raises(ImageValidationError, match="identical source dimensions"):
        preprocess_modalities(images, settings)


def test_empty_and_unsupported_images_are_rejected(settings):
    images = {name: png_bytes() for name in MODALITY_ORDER}
    images["T1"] = b""

    with pytest.raises(ImageValidationError, match="empty"):
        preprocess_modalities(images, settings)

    images["T1"] = b"not an image"
    with pytest.raises(ImageValidationError, match="readable supported image"):
        preprocess_modalities(images, settings)
