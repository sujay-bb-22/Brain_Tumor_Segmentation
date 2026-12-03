# API Documentation

The FastAPI service exposes JSON system endpoints and one multipart segmentation endpoint.

## Base URL

- Development: `http://127.0.0.1:8000`
- Production: set from the deployed backend URL.

## `GET /`

Returns basic API information.

Example response:

```json
{
  "name": "Brain Tumor Segmentation API",
  "version": "0.1.0",
  "status": "available",
  "documentation": "/docs"
}
```

In production, Swagger documentation is disabled when `APP_ENV=production`.

## `GET /health`

Returns API and model status for observability and the frontend status display.

Example when inference is disabled:

```json
{
  "api_status": "ok",
  "model_status": "disabled",
  "device": "cpu",
  "checkpoint_available": false,
  "architecture_compatibility_status": "unverified",
  "strict_load_succeeded": false,
  "error": "Inference is disabled by configuration."
}
```

## `GET /health/live`

Liveness check.

```json
{
  "api_status": "ok",
  "status": "alive"
}
```

## `POST /api/dataset/prepare`

Accepts one `multipart/form-data` field named `dataset` containing an HDF5 `.h5` file.

The endpoint:

- Requires a `.h5` filename.
- Reads up to `MAX_UPLOAD_BYTES` bytes.
- Requires an `image` HDF5 dataset.
- Accepts `(240, 240, 4)` or `(4, 240, 240)` numeric arrays.
- Rejects empty, NaN, infinity, wrong-channel, and wrong-dimension data.
- Ignores an optional `mask` dataset.
- Converts the image to `(1, 4, 240, 240)` without normalization in the verified notebook pipeline.
- Does not run model inference.

Success response:

```json
{
  "preparation_status": "ready",
  "dataset_format": "hdf5",
  "input_shape": [1, 4, 240, 240],
  "channel_order": ["FLAIR", "T1", "T1ce", "T2"],
  "channel_order_verified": true,
  "mask_used": false,
  "prediction_status": "prepared_not_inferred",
  "message": "Dataset image and channel dimensions are valid; no mask or tumor prediction was generated."
}
```

Channel order is verified against the original notebook as FLAIR, T1, T1ce, T2. ZIP and NIfTI uploads are not implemented by this endpoint.

## `POST /api/predict/hdf5`

Accepts one `.h5` file in multipart field `dataset` and runs the actual strict-loaded U-Net checkpoint.

The endpoint:

- Requires numeric `image` data shaped `(240, 240, 4)` or `(4, 240, 240)`.
- Uses channel order FLAIR, T1, T1ce, T2.
- Casts the image to float32 without adding notebook-incompatible normalization.
- Returns `(1, 1, 240, 240)`-compatible binary mask, probability, FLAIR preview, and overlay PNG representations.
- Optionally accepts a numeric `mask` shaped `(240, 240)`, `(240, 240, 1)`, or `(240, 240, 3)`.
- Converts three-channel masks with `np.any(mask > 0, axis=-1)` and calculates sample-level Dice and IoU.
- Also returns sample-level precision and recall using `TP/(TP+FP)` and `TP/(TP+FN)` with `zero_division=0`.
- For an empty prediction and empty ground truth, existing Dice/IoU behavior remains 1.0; precision and recall use zero_division=0 and return 0.0.
- Returns `ground_truth_available=false` and null sample metrics when no valid ground-truth mask exists.
- Never returns clinical diagnosis or fabricated predictions.

When a valid mask is included, comparison fields are `ground_truth_pixel_count`, `sample_dice`, `sample_iou`, `sample_precision`, and `sample_recall`. If no mask is included, `ground_truth_available` is false and all comparison values are null.

## `GET /health/ready`

Readiness check.

- `200`: model status is `ready`.
- `503`: model unavailable, disabled, failed, or unverified.

The response contains the API status and model health fields.

## `POST /api/image/prepare`

Accepts one `multipart/form-data` field named `image` containing JPG, JPEG, or PNG data.

The endpoint:

- Verifies an actual JPEG or PNG format.
- Rejects empty, corrupted, unsupported, or oversized files.
- Converts the image to grayscale for processing.
- Resizes to 240 x 240 for preview.
- Returns original dimensions and processed dimensions.
- Returns base64 PNG previews.
- Marks `four_modality_compatible` as `false`.
- Does not generate a tumor mask or confidence score.

## `POST /api/image/convert-h5`

Accepts one JPEG/JPG/PNG image and returns a downloadable HDF5 file named `processed_mri_image.h5`.

The HDF5 structure contains:

- `image`, shaped `(240, 240, 1)`.
- Original filename and dimensions.
- Processed dimensions.
- `four_modality_compatible=false` metadata.
- A conversion warning that the file must not be treated as a four-modality dataset.

This endpoint does not duplicate the image into missing modality channels.

## Legacy `POST /api/predict`

Accepts `multipart/form-data` with four uploads and an alignment confirmation.

### Required fields

| Field | Type | Description |
|---|---|---|
| `flair` | file | FLAIR PNG, JPEG, BMP, or TIFF raster |
| `t1` | file | T1 raster |
| `t1ce` | file | T1 contrast-enhanced raster |
| `t2` | file | T2 raster |
| `same_patient_slice_aligned` | form boolean | Must be `true` |

Example multipart request from JavaScript:

```javascript
const form = new FormData();
form.append("flair", flairFile, flairFile.name);
form.append("t1", t1File, t1File.name);
form.append("t1ce", t1ceFile, t1ceFile.name);
form.append("t2", t2File, t2File.name);
form.append("same_patient_slice_aligned", "true");

const response = await fetch("http://127.0.0.1:8000/api/predict", {
  method: "POST",
  body: form,
});
```

### Validation rules

- Exactly FLAIR, T1, T1ce, and T2 are required.
- One image frame is required.
- Supported formats are PNG, JPEG, BMP, and TIFF.
- Images must be readable and non-empty.
- Each image is limited by `MAX_UPLOAD_BYTES`.
- Combined raster dimensions are limited by `MAX_IMAGE_PIXELS`.
- All source dimensions must match.
- Images are converted to grayscale and resized to 240 x 240 by the raster preprocessing pipeline; the verified HDF5 path does not resize or normalize its values.

### Success response

```json
{
  "prediction_status": "success",
  "tumor_detected": true,
  "tumor_pixel_count": 1234,
  "tumor_percentage": 2.1424,
  "tumor_area_percentage": 2.1424,
  "inference_duration_ms": 125.5,
  "binary_mask_base64": "...",
  "original_mri_base64": "...",
  "segmentation_overlay_base64": "...",
  "probability_map_base64": "...",
  "image_mime_type": "image/png"
}
```

The base64 fields are PNG images. `tumor_area_percentage` is the positive-pixel percentage of the 240 x 240 two-dimensional output, not a physical area or volume.

### Error responses

| Status | Meaning |
|---|---|
| `400` | Empty, unreadable, unsupported, mismatched, or invalid image input |
| `413` | Per-image or request size limit exceeded |
| `422` | Missing modality or alignment attestation is not true |
| `500` | Backend prediction execution failed |
| `503` | Model missing, disabled, incompatible, unverified, or not ready |

The frontend reads FastAPI `detail` strings and Axios/HTTP error responses and displays the returned message without generating a local fallback prediction.

## CORS

CORS is controlled by `CORS_ORIGINS`, with origins separated by commas. Development origins and the exact production frontend origin must be explicitly allowed.
