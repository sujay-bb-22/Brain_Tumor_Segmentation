from __future__ import annotations

import io

import h5py
import numpy as np
from PIL import Image
from fastapi.testclient import TestClient
import torch

from backend.app.core.config import Settings
from backend.app.main import create_app
from backend.app.model import UNet

from backend.tests.conftest import png_bytes


def h5_bytes(image=None, include_mask=False, mask=None):
    if image is None:
        image = np.zeros((240, 240, 4), dtype=np.float32)
    buffer = io.BytesIO()
    with h5py.File(buffer, "w") as hdf5:
        hdf5.create_dataset("image", data=image)
        if include_mask:
            mask_data = mask if mask is not None else np.ones((240, 240), dtype=np.uint8)
            hdf5.create_dataset("mask", data=mask_data)
    return buffer.getvalue()


def _four_files(content: bytes | None = None):
    content = content if content is not None else png_bytes()
    return {
        "flair": ("flair.png", content, "image/png"),
        "t1": ("t1.png", content, "image/png"),
        "t1ce": ("t1ce.png", content, "image/png"),
        "t2": ("t2.png", content, "image/png"),
    }


def test_liveness_endpoint(client):
    response = client.get("/health/live")

    assert response.status_code == 200
    assert response.json() == {"api_status": "ok", "status": "alive"}


def test_readiness_endpoint_reports_model_unavailable(client):
    response = client.get("/health/ready")

    assert response.status_code == 503
    assert response.json()["model_status"] == "disabled"


def test_root_endpoint(client):
    response = client.get("/")

    assert response.status_code == 200
    assert response.json()["documentation"] == "/docs"


def test_health_endpoint_reports_unavailable_checkpoint(client):
    response = client.get("/health")

    assert response.status_code == 200
    payload = response.json()
    assert payload["api_status"] == "ok"
    assert payload["model_status"] == "disabled"
    assert payload["checkpoint_available"] is False
    assert payload["architecture_compatibility_status"] == "unverified"


def test_valid_hdf5_dataset_is_prepared_without_using_mask(client):
    response = client.post(
        "/api/dataset/prepare",
        files={"dataset": ("slice.h5", h5_bytes(include_mask=True), "application/x-hdf5")},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["preparation_status"] == "ready"
    assert payload["input_shape"] == [1, 4, 240, 240]
    assert payload["channel_order"] == ["FLAIR", "T1", "T1ce", "T2"]
    assert payload["channel_order_verified"] is True
    assert payload["mask_used"] is False
    assert payload["prediction_status"] == "prepared_not_inferred"


def test_hdf5_dataset_rejects_missing_image(client):
    buffer = io.BytesIO()
    with h5py.File(buffer, "w") as hdf5:
        hdf5.create_dataset("mask", data=np.ones((240, 240), dtype=np.uint8))

    response = client.post(
        "/api/dataset/prepare",
        files={"dataset": ("slice.h5", buffer.getvalue(), "application/x-hdf5")},
    )

    assert response.status_code == 400
    assert "missing" in response.json()["detail"].lower()


def test_hdf5_dataset_rejects_wrong_channel_count(client):
    response = client.post(
        "/api/dataset/prepare",
        files={"dataset": ("slice.h5", h5_bytes(np.zeros((240, 240, 3), dtype=np.float32)), "application/x-hdf5")},
    )

    assert response.status_code == 400
    assert "240, 240, 4" in response.json()["detail"]


def test_hdf5_dataset_rejects_nan_and_infinity(client):
    for value in (np.nan, np.inf):
        response = client.post(
            "/api/dataset/prepare",
            files={"dataset": ("slice.h5", h5_bytes(np.full((240, 240, 4), value, dtype=np.float32)), "application/x-hdf5")},
        )
        assert response.status_code == 400
        assert "NaN or infinity" in response.json()["detail"]


def test_hdf5_dataset_rejects_corrupted_file(client):
    response = client.post(
        "/api/dataset/prepare",
        files={"dataset": ("slice.h5", b"not an hdf5 file", "application/x-hdf5")},
    )

    assert response.status_code == 400
    assert "readable HDF5" in response.json()["detail"]


def test_hdf5_dataset_rejects_wrong_extension(client):
    response = client.post(
        "/api/dataset/prepare",
        files={"dataset": ("slice.npy", h5_bytes(), "application/octet-stream")},
    )

    assert response.status_code == 400
    assert "Unsupported dataset type" in response.json()["detail"]


def test_direct_hdf5_rejects_wrong_extension(client):
    response = client.post(
        "/api/predict/hdf5",
        files={"dataset": ("slice.npy", h5_bytes(), "application/octet-stream")},
    )
    assert response.status_code == 400
    assert "Unsupported dataset type" in response.json()["detail"]


def test_direct_hdf5_rejects_missing_image(client):
    buffer = io.BytesIO()
    with h5py.File(buffer, "w") as hdf5:
        hdf5.create_dataset("mask", data=np.ones((240, 240), dtype=np.uint8))
    response = client.post(
        "/api/predict/hdf5",
        files={"dataset": ("slice.h5", buffer.getvalue(), "application/x-hdf5")},
    )
    assert response.status_code == 400
    assert "missing the required 'image' key" in response.json()["detail"]


def test_direct_hdf5_valid_with_mask_is_integrated_with_model(tmp_path):
    checkpoint = tmp_path / "reference.pth"
    torch.save(UNet(base_channels=32).state_dict(), checkpoint)
    settings = Settings(
        _env_file=None,
        model_inference_enabled=True,
        model_checkpoint_path=checkpoint,
        model_architecture_verified=True,
        model_preprocessing_verified=True,
        model_base_channels=32,
        model_normalization="none",
        model_output_is_logits=True,
        model_threshold=0.5,
    )
    with TestClient(create_app(settings)) as test_client:
        response = test_client.post(
            "/api/predict/hdf5",
            files={"dataset": ("slice.h5", h5_bytes(include_mask=True), "application/x-hdf5")},
        )

    assert response.status_code == 200
    payload = response.json()
    assert payload["prediction_status"] == "success"
    assert payload["ground_truth_available"] is True
    assert payload["ground_truth_pixel_count"] == 240 * 240
    assert payload["sample_dice"] is not None
    assert payload["sample_iou"] is not None
    predicted_pixels = payload["tumor_pixel_count"]
    assert payload["sample_precision"] == (1.0 if predicted_pixels else 0.0)
    assert payload["sample_recall"] == predicted_pixels / (240 * 240)


def test_direct_hdf5_precision_recall_use_zero_division_zero_for_empty_ground_truth(tmp_path):
    checkpoint = tmp_path / "reference.pth"
    torch.save(UNet(base_channels=32).state_dict(), checkpoint)
    settings = Settings(
        _env_file=None,
        model_inference_enabled=True,
        model_checkpoint_path=checkpoint,
        model_architecture_verified=True,
        model_preprocessing_verified=True,
        model_base_channels=32,
        model_normalization="none",
        model_output_is_logits=True,
        model_threshold=0.5,
    )
    empty_mask = np.zeros((240, 240, 3), dtype=np.uint8)
    with TestClient(create_app(settings)) as test_client:
        response = test_client.post(
            "/api/predict/hdf5",
            files={
                "dataset": (
                    "empty-mask.h5",
                    h5_bytes(include_mask=True, mask=empty_mask),
                    "application/x-hdf5",
                )
            },
        )

    assert response.status_code == 200
    payload = response.json()
    assert payload["sample_precision"] == 0.0
    assert payload["sample_recall"] == 0.0


def test_direct_hdf5_without_ground_truth_returns_null_sample_metrics(tmp_path):
    checkpoint = tmp_path / "reference.pth"
    torch.save(UNet(base_channels=32).state_dict(), checkpoint)
    settings = Settings(
        _env_file=None,
        model_inference_enabled=True,
        model_checkpoint_path=checkpoint,
        model_architecture_verified=True,
        model_preprocessing_verified=True,
        model_base_channels=32,
        model_normalization="none",
        model_output_is_logits=True,
        model_threshold=0.5,
    )
    with TestClient(create_app(settings)) as test_client:
        response = test_client.post(
            "/api/predict/hdf5",
            files={"dataset": ("without-mask.h5", h5_bytes(), "application/x-hdf5")},
        )

    assert response.status_code == 200
    payload = response.json()
    assert payload["ground_truth_available"] is False
    assert payload["sample_dice"] is None
    assert payload["sample_iou"] is None
    assert payload["sample_precision"] is None
    assert payload["sample_recall"] is None


def raster_bytes(mode="RGB", fmt="PNG", size=(320, 280), color=(100, 150, 200)):
    buffer = io.BytesIO()
    if mode == "RGBA":
        image = Image.new("RGBA", size, color=(100, 150, 200, 128))
    elif mode == "L":
        image = Image.new("L", size, color=150)
    else:
        image = Image.new(mode, size, color=color)
    image.save(buffer, format=fmt)
    return buffer.getvalue()


def test_valid_png_is_preprocessed_without_prediction(client):
    response = client.post(
        "/api/image/prepare",
        files={"image": ("scan.png", raster_bytes("L", "PNG"), "image/png")},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["processing_status"] == "ready"
    assert payload["processed_dimensions"] == {"width": 240, "height": 240}
    assert payload["four_modality_compatible"] is False
    assert payload["prediction_status"] == "not_available"


def test_valid_rgb_and_rgba_images_are_preprocessed(client):
    for mode, filename in (("RGB", "scan.jpg"), ("RGBA", "scan.png")):
        response = client.post(
            "/api/image/prepare",
            files={"image": (filename, raster_bytes(mode, "PNG" if mode == "RGBA" else "JPEG"), "image/png" if mode == "RGBA" else "image/jpeg")},
        )
        assert response.status_code == 200


def test_invalid_and_unsupported_image_types_are_rejected(client):
    response = client.post(
        "/api/image/prepare",
        files={"image": ("scan.bmp", raster_bytes("RGB", "BMP"), "image/bmp")},
    )
    assert response.status_code == 400

    response = client.post(
        "/api/image/prepare",
        files={"image": ("scan.png", b"not an image", "image/png")},
    )
    assert response.status_code == 400
    assert "readable" in response.json()["detail"]


def test_single_image_conversion_creates_one_channel_h5(client):
    response = client.post(
        "/api/image/convert-h5",
        files={"image": ("scan.png", raster_bytes("L", "PNG"), "image/png")},
    )

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("application/x-hdf5")
    assert response.headers["content-disposition"].endswith('processed_mri_image.h5"')

    with h5py.File(io.BytesIO(response.content), "r") as hdf5:
        assert hdf5["image"].shape == (240, 240, 1)
        assert hdf5["image"].attrs["channel_count"] == 1
        assert bool(hdf5.attrs["four_modality_compatible"]) is False
        assert "Single-image" in hdf5.attrs["conversion_note"]


def test_missing_modality_is_rejected(client):
    files = _four_files()
    files.pop("t2")
    response = client.post(
        "/api/predict",
        files=files,
        data={"same_patient_slice_aligned": "true"},
    )

    assert response.status_code == 422


def test_invalid_file_is_rejected(client):
    response = client.post(
        "/api/predict",
        files=_four_files(b"not an image"),
        data={"same_patient_slice_aligned": "true"},
    )

    assert response.status_code == 400
    assert "readable supported image" in response.json()["detail"]


def test_per_image_size_limit_is_enforced(client):
    files = _four_files()
    files["flair"] = ("flair.png", b"x" * (1024 * 1024 + 1), "image/png")
    response = client.post(
        "/api/predict",
        files=files,
        data={"same_patient_slice_aligned": "true"},
    )

    assert response.status_code == 413


def test_alignment_attestation_is_required_to_be_true(client):
    response = client.post(
        "/api/predict",
        files=_four_files(),
        data={"same_patient_slice_aligned": "false"},
    )

    assert response.status_code == 422


def test_prediction_is_unavailable_without_verified_model(client):
    response = client.post(
        "/api/predict",
        files=_four_files(),
        data={"same_patient_slice_aligned": "true"},
    )

    assert response.status_code == 503
    assert "prediction_status" not in response.json()


def test_swagger_documentation_is_available(client):
    response = client.get("/docs")

    assert response.status_code == 200
    assert "swagger-ui" in response.text.lower()


def test_prediction_response_schema_is_documented(client):
    response = client.get("/openapi.json")
    assert response.status_code == 200

    schema = response.json()["components"]["schemas"]["PredictionResponse"]
    properties = schema["properties"]
    assert {
        "prediction_status",
        "tumor_detected",
        "tumor_pixel_count",
        "tumor_percentage",
        "tumor_area_percentage",
        "inference_duration_ms",
        "binary_mask_base64",
        "original_mri_base64",
        "segmentation_overlay_base64",
        "probability_map_base64",
        "mri_modalities_base64",
    }.issubset(properties)
    assert "/api/predict" in response.json()["paths"]
