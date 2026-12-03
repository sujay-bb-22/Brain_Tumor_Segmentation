"""Load and retain the configured model once during application startup."""

from __future__ import annotations

from collections.abc import Mapping
from pathlib import Path
from typing import Any

import torch
from torch import Tensor

from .core.config import Settings
from .model import UNet


class ModelUnavailableError(RuntimeError):
    """Raised when inference is requested without a verified loaded model."""


class ModelManager:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.model: UNet | None = None
        self.status = "not_initialized"
        self.device = torch.device("cpu")
        self.checkpoint_available = False
        self.architecture_compatibility_status = "unverified"
        self.strict_load_succeeded = False
        self.error: str | None = None

    def _select_device(self) -> torch.device:
        requested = self.settings.model_device
        if requested == "cpu":
            return torch.device("cpu")
        if requested == "cuda":
            if not torch.cuda.is_available():
                raise RuntimeError("CUDA was requested but is not available.")
            return torch.device("cuda")
        return torch.device("cuda" if torch.cuda.is_available() else "cpu")

    @staticmethod
    def _extract_state_dict(checkpoint: Any) -> Mapping[str, Tensor]:
        if not isinstance(checkpoint, Mapping):
            raise ValueError("Checkpoint must be a state-dict mapping or a supported wrapper.")

        candidates = [checkpoint]
        for wrapper_key in ("state_dict", "model_state_dict"):
            wrapped = checkpoint.get(wrapper_key)
            if isinstance(wrapped, Mapping):
                candidates.insert(0, wrapped)

        for candidate in candidates:
            if candidate and all(
                isinstance(key, str) and isinstance(value, Tensor)
                for key, value in candidate.items()
            ):
                return candidate
        raise ValueError(
            "No tensor-only state dict found. Supported formats are a raw state dict, "
            "or a mapping containing 'state_dict' or 'model_state_dict'."
        )

    def load(self) -> None:
        """Initialize and strictly load weights; retain failures for health reporting."""
        self.model = None
        self.error = None
        self.strict_load_succeeded = False
        self.architecture_compatibility_status = "unverified"

        try:
            self.device = self._select_device()
        except RuntimeError as exc:
            self.status = "failed"
            self.error = str(exc)
            return

        checkpoint_path = self.settings.resolved_checkpoint_path
        self.checkpoint_available = checkpoint_path.is_file()
        if not self.settings.model_inference_enabled:
            self.status = "disabled"
            self.error = "Inference is disabled by configuration."
            return
        if not self.checkpoint_available:
            self.status = "unavailable"
            self.error = f"Checkpoint not found at {checkpoint_path}."
            return

        try:
            model = UNet(base_channels=self.settings.model_base_channels)
            checkpoint = torch.load(
                checkpoint_path,
                map_location=self.device,
                weights_only=True,
            )
            state_dict = self._extract_state_dict(checkpoint)
            model.load_state_dict(state_dict, strict=True)
            model.to(self.device)
            model.eval()
            self.model = model
            self.strict_load_succeeded = True
        except Exception as exc:
            self.status = "failed"
            self.architecture_compatibility_status = "incompatible"
            self.error = f"Strict checkpoint loading failed: {exc}"
            return

        if not self.settings.model_architecture_verified:
            self.status = "unverified"
            self.error = (
                "Strict state-dict loading succeeded, but architecture compatibility "
                "has not been verified against the training source."
            )
            return

        self.architecture_compatibility_status = "verified"
        if not self.settings.model_preprocessing_verified:
            self.status = "unverified"
            self.error = "Training-matched preprocessing has not been verified."
            return
        if self.settings.model_threshold is None:
            self.status = "unverified"
            self.error = "MODEL_THRESHOLD must be set from the training/evaluation contract."
            return

        self.status = "ready"
        self.error = None

    def require_ready(self) -> tuple[UNet, torch.device]:
        if self.status != "ready" or self.model is None:
            raise ModelUnavailableError(self.error or "Model is not ready for inference.")
        return self.model, self.device

    def health(self) -> dict[str, object]:
        return {
            "model_status": self.status,
            "device": str(self.device),
            "checkpoint_available": self.checkpoint_available,
            "architecture_compatibility_status": self.architecture_compatibility_status,
            "strict_load_succeeded": self.strict_load_succeeded,
            "error": self.error,
        }
