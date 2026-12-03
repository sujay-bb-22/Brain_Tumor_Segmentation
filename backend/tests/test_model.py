from __future__ import annotations

import pytest
import torch

from backend.app.model import UNet


def test_reference_unet_output_dimensions():
    model = UNet(base_channels=32).eval()
    inputs = torch.zeros((1, 4, 240, 240), dtype=torch.float32)

    with torch.inference_mode():
        outputs = model(inputs)

    assert tuple(outputs.shape) == (1, 1, 240, 240)


def test_reference_unet_rejects_wrong_channel_count():
    model = UNet(base_channels=32)

    with pytest.raises(ValueError, match=r"shape \(batch, 4, 240, 240\)"):
        model(torch.zeros((1, 3, 240, 240)))


def test_reference_unet_rejects_unsupported_dimensions():
    model = UNet(base_channels=32)

    with pytest.raises(ValueError, match="240 x 240"):
        model(torch.zeros((1, 4, 238, 240)))
