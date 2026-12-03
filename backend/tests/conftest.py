from __future__ import annotations

from io import BytesIO

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from backend.app.core.config import Settings
from backend.app.main import create_app


@pytest.fixture

def settings(tmp_path) -> Settings:
    return Settings(
        _env_file=None,
        model_inference_enabled=False,
        model_checkpoint_path=tmp_path / "missing-checkpoint.pth",
        model_normalization="none",
        max_upload_bytes=1024 * 1024,
    )


@pytest.fixture

def client(settings: Settings):
    with TestClient(create_app(settings)) as test_client:
        yield test_client


def png_bytes(value: int = 80, size: tuple[int, int] = (240, 240)) -> bytes:
    buffer = BytesIO()
    Image.new("L", size, color=value).save(buffer, format="PNG")
    return buffer.getvalue()
