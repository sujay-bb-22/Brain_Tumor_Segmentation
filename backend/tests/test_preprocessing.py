from __future__ import annotations

from io import BytesIO

import numpy as np
import pytest
import torch
from PIL import Image

from backend.app.preprocessing import (
    ImageValidationError,
    MODALITY_ORDER,
    normalize_mri_for_visualization,
    preprocess_hdf5_image,
    preprocess_modalities,
)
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


def test_negative_and_positive_float_mri_visualization_is_visible(settings):
    negative = normalize_mri_for_visualization(np.array([[-100.0, -50.0], [0.0, 100.0]], dtype=np.float32))
    positive = normalize_mri_for_visualization(np.array([[10.0, 20.0], [30.0, 40.0]], dtype=np.float32))

    assert negative.dtype == np.uint8
    assert negative.shape == (2, 2)
    assert np.ptp(negative) > 0
    assert positive.dtype == np.uint8
    assert np.ptp(positive) > 0


def test_nan_infinite_and_constant_mri_visualization_is_safe():
    nan_channel = normalize_mri_for_visualization(
        np.array([[np.nan, np.inf], [-np.inf, 5.0]], dtype=np.float32)
    )
    constant_channel = normalize_mri_for_visualization(
        np.full((240, 240), 7.0, dtype=np.float32)
    )

    assert nan_channel.dtype == np.uint8
    assert np.isfinite(nan_channel.astype(np.float32)).all()
    assert np.unique(constant_channel).tolist() == [128]


def test_all_hdf5_modalities_are_normalized_independently_without_mutating_input(settings):
    original = np.zeros((240, 240, 4), dtype=np.float32)
    for index in range(4):
        original[:, :, index] = (index - 1.5) * 100.0 + np.arange(240 * 240).reshape(240, 240) % 100
    before = original.copy()

    result = preprocess_hdf5_image(original, settings)

    assert set(result.modality_previews) == set(MODALITY_ORDER)
    for preview in result.modality_previews.values():
        assert preview.shape == (240, 240)
        assert preview.dtype == np.uint8
        assert np.ptp(preview) > 0
    np.testing.assert_array_equal(original, before)


def test_empty_and_unsupported_images_are_rejected(settings):
    images = {name: png_bytes() for name in MODALITY_ORDER}
    images["T1"] = b""

    with pytest.raises(ImageValidationError, match="empty"):
        preprocess_modalities(images, settings)

    images["T1"] = b"not an image"
    with pytest.raises(ImageValidationError, match="readable supported image"):
        preprocess_modalities(images, settings)
