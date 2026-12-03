from __future__ import annotations

import pytest
import torch

from backend.app.model import UNet
from backend.app.model_loader import ModelManager, ModelUnavailableError
from backend.app.core.config import Settings


def _settings(checkpoint, **overrides):
    values = {
        "_env_file": None,
        "model_inference_enabled": True,
        "model_checkpoint_path": checkpoint,
        "model_architecture_verified": False,
        "model_preprocessing_verified": False,
        "model_base_channels": 32,
        "model_threshold": 0.5,
    }
    values.update(overrides)
    return Settings(**values)


def test_missing_checkpoint_is_reported_without_crashing(tmp_path):
    manager = ModelManager(_settings(tmp_path / "missing.pth"))

    manager.load()

    assert manager.status == "unavailable"
    assert manager.health()["checkpoint_available"] is False
    with pytest.raises(ModelUnavailableError):
        manager.require_ready()


def test_strict_load_failure_is_reported(tmp_path):
    checkpoint = tmp_path / "bad.pth"
    torch.save({"unexpected.weight": torch.ones(1)}, checkpoint)
    manager = ModelManager(_settings(checkpoint, model_architecture_verified=True))

    manager.load()

    assert manager.status == "failed"
    assert manager.architecture_compatibility_status == "incompatible"
    assert manager.strict_load_succeeded is False


def test_strict_state_dict_load_does_not_claim_unverified_architecture(tmp_path):
    checkpoint = tmp_path / "reference-state.pth"
    torch.save(UNet(base_channels=32).state_dict(), checkpoint)
    manager = ModelManager(_settings(checkpoint))

    manager.load()

    assert manager.status == "unverified"
    assert manager.strict_load_succeeded is True
    assert manager.architecture_compatibility_status == "unverified"
    with pytest.raises(ModelUnavailableError):
        manager.require_ready()
