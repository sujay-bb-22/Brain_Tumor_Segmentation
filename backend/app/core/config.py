"""Environment-backed application settings."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
PROJECT_ROOT = BACKEND_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        env_ignore_empty=True,
        extra="ignore",
        populate_by_name=True,
    )

    app_env: str = Field(default="development", validation_alias="APP_ENV")
    api_host: str = Field(default="127.0.0.1", validation_alias="API_HOST")
    api_port: int = Field(default=8000, validation_alias="API_PORT")
    cors_origins: str = Field(
        default=(
            "http://localhost:5173,http://127.0.0.1:5173,"
            "http://localhost:3000"
        ),
        validation_alias="CORS_ORIGINS",
    )
    max_upload_bytes: int = Field(
        default=10 * 1024 * 1024, gt=0, validation_alias="MAX_UPLOAD_BYTES"
    )
    max_image_pixels: int = Field(
        default=16_777_216, gt=0, validation_alias="MAX_IMAGE_PIXELS"
    )
    model_inference_enabled: bool = Field(
        default=True, validation_alias="MODEL_INFERENCE_ENABLED"
    )
    model_checkpoint_path: Path = Field(
        default=PROJECT_ROOT / "models" / "best_unet_brats2020.pth",
        validation_alias="MODEL_CHECKPOINT_PATH",
    )
    model_architecture_verified: bool = Field(
        default=True, validation_alias="MODEL_ARCHITECTURE_VERIFIED"
    )
    model_preprocessing_verified: bool = Field(
        default=True, validation_alias="MODEL_PREPROCESSING_VERIFIED"
    )
    model_base_channels: int = Field(
        default=32, gt=0, validation_alias="MODEL_BASE_CHANNELS"
    )
    model_device: Literal["auto", "cpu", "cuda"] = Field(
        default="auto", validation_alias="MODEL_DEVICE"
    )
    model_normalization: Literal["minmax", "zscore", "none"] = Field(
        default="none", validation_alias="MODEL_NORMALIZATION"
    )
    model_output_is_logits: bool = Field(
        default=True, validation_alias="MODEL_OUTPUT_IS_LOGITS"
    )
    model_threshold: float | None = Field(
        default=0.5, ge=0.0, le=1.0, validation_alias="MODEL_THRESHOLD"
    )

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def resolved_checkpoint_path(self) -> Path:
        path = self.model_checkpoint_path
        if not path.is_absolute():
            path = PROJECT_ROOT / path
        return path.resolve()


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
