# Backend

FastAPI service for binary segmentation of one 240 x 240 brain MRI slice using four named modalities in this order: FLAIR, T1, T1ce, T2. All images must be from the same patient and slice and spatially aligned. The API checks readable formats and matching source dimensions, but it cannot prove patient identity, slice identity, or registration; the request includes an uploader attestation for this requirement.

## Setup

From the repository root in PowerShell:

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r backend/requirements.txt
Copy-Item backend/.env.example backend/.env
uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000
```

Swagger UI: `http://127.0.0.1:8000/docs`. Health: `http://127.0.0.1:8000/health`.

Install a PyTorch wheel appropriate to the target machine if the default package resolution does not match the desired CPU/CUDA setup. The service automatically selects CUDA when available unless `MODEL_DEVICE` selects a device explicitly.

## Model Compatibility Gate

The verified artifact path is `models/best_unet_brats2020.pth`. The U-Net in `app/model.py` matches the original notebook architecture: 4 input channels, 32/64/128/256/512 feature widths, BatchNorm and ReLU DoubleConv blocks, max pooling, transposed convolutions, skip connections, and 1 output channel. Loading is strict against `checkpoint["model_state_dict"]`.

The verified runtime contract enables inference, with `MODEL_NORMALIZATION=none`, `MODEL_OUTPUT_IS_LOGITS=true`, and `MODEL_THRESHOLD=0.5`. HDF5 images are cast to float32, transposed to channels-first if needed, and are not normalized. Masks are constructed from `torch.sigmoid(logits) > 0.5`. The modality order is FLAIR, T1, T1ce, T2.

Raster inputs are preview/preprocessing only unless all four corresponding aligned modalities are supplied. The application converts raster previews to grayscale and resizes to 240 x 240, but single JPG/PNG input is never duplicated into four channels or described as tumor segmentation.

Supported single-frame image formats are PNG, JPEG, BMP, and TIFF. The API enforces a per-image size limit and a request-size limit, reads each upload in memory, and does not persist uploaded scans. Returned previews and masks are base64-encoded PNGs. Tumor area percentage is only the percentage of positive pixels in this 2D output, not physical area or tumor volume.

## API

- `GET /`: service information.
- `GET /health`: API state, model state, selected device, checkpoint availability, strict-load status, architecture compatibility state, and any startup error.
- `POST /api/predict/hdf5`: one BraTS `.h5` upload; returns actual prediction visualizations and, when a valid mask is included, sample Dice, IoU, precision and recall.
- `POST /api/predict`: multipart uploads named `flair`, `t1`, `t1ce`, and `t2`, plus `same_patient_slice_aligned=true`. Missing model or unverified contract returns HTTP 503; malformed images return 400; absent fields or missing attestation return 422; size violations return 413.

## Tests

From the repository root:

```powershell
python -m pytest backend/tests -q
python -m compileall -q backend/app backend/tests
```

Tests do not require the trained checkpoint. They use locally-created reference state dicts for isolated loader/API tests and do not treat their outputs as trained-model predictions. Genuine trained-checkpoint validation is recorded in `validation evidence/phase_9_3_4/`.
