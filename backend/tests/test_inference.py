from __future__ import annotations

import base64

import cv2
import numpy as np
import torch

from backend.app.core.config import Settings
from backend.app.inference import predict
from backend.app.model import UNet
from backend.app.model_loader import ModelManager
from backend.app.preprocessing import preprocess_modalities
from backend.tests.conftest import png_bytes


def test_real_reference_model_inference_returns_four_240_png_visualizations(tmp_path):
    checkpoint = tmp_path / "reference.pth"
    torch_model = UNet(base_channels=32)
    torch.save(torch_model.state_dict(), checkpoint)
    settings = Settings(
        _env_file=None,
        model_inference_enabled=True,
        model_checkpoint_path=checkpoint,
        model_architecture_verified=True,
        model_preprocessing_verified=True,
        model_base_channels=32,
        model_normalization="minmax",
        model_output_is_logits=True,
        model_threshold=0.5,
    )
    manager = ModelManager(settings)
    manager.load()
    assert manager.status == "ready"

    preprocessed = preprocess_modalities(
        {name: png_bytes(value=80) for name in ("FLAIR", "T1", "T1ce", "T2")},
        settings,
    )
    result = predict(preprocessed, manager, settings)

    for encoded in (
        result.binary_mask_base64,
        result.original_mri_base64,
        result.segmentation_overlay_base64,
        result.probability_map_base64,
    ):
        raw = base64.b64decode(encoded, validate=True)
        image = cv2.imdecode(np.frombuffer(raw, dtype=np.uint8), cv2.IMREAD_UNCHANGED)
        assert image is not None
        assert image.shape[:2] == (240, 240)

    assert result.tumor_pixel_count >= 0
    assert result.tumor_pixel_count <= 240 * 240
    assert 0.0 <= result.tumor_percentage <= 100.0
