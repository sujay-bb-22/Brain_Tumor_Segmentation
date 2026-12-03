# Architecture

## System context

```mermaid
flowchart LR
  U[User] --> F[React frontend]
  F -->|HDF5 dataset or four aligned rasters| A[FastAPI API]
  A --> V[Format, size, structure and dimension validation]
  V --> P[Training-matched four-channel preparation]
  P --> M{Verified model ready?}
  M -->|No| E[503 model unavailable]
  M -->|Yes| I[PyTorch U-Net inference]
  I --> O[Binary mask and PNG visualizations]
  O --> F
  E --> F
```

## Frontend architecture

- `frontend/src/App.tsx`: active page state and shared hooks.
- `frontend/src/components/Layout.tsx`: navigation and application shell.
- `frontend/src/pages/`: dashboard, MRI analysis, and model information views.
- `frontend/src/hooks/useAnalysis.ts`: upload state, browser validation, preview cleanup, reset, and request lifecycle.
- `frontend/src/hooks/useApiStatus.ts`: periodic backend health polling.
- `frontend/src/services/api.ts`: Axios prediction submission and health/prediction response parsing.
- `frontend/src/components/Uploads.tsx`: modality cards and file dropzones.
- `frontend/src/components/ResultsViewer.tsx`: comparison tabs and result metrics.
- `frontend/src/types/`: frontend API and modality contracts.
- `frontend/src/styles.css`: responsive application styling.

The frontend validates the four ready modalities and the alignment attestation before enabling analysis. It does not create masks locally.

## Backend architecture

- `backend/app/main.py`: application lifecycle, CORS, middleware, system endpoints, and routers.
- `backend/app/api/routes.py`: HDF5 and four-raster prediction routes, preview/preparation endpoints and Pydantic responses.
- `backend/app/core/config.py`: environment-backed settings and configurable checkpoint path.
- `backend/app/model.py`: notebook-matched four-input, one-output 2D U-Net.
- `backend/app/model_loader.py`: strict state-dict loading and readiness status.
- `backend/app/preprocessing.py`: raster decoding and tensor construction.
- `backend/app/inference.py`: model execution, sigmoid/thresholding, prediction visualizations and timing.

## Startup and model loading

The model manager loads once during FastAPI lifespan startup. It reports `disabled`, `unavailable`, `failed`, `unverified`, or `ready` through `/health`.

Prediction is accepted only after strict loading and verification gates succeed. The trained checkpoint at `models/best_unet_brats2020.pth` is strict-loaded locally. HDF5 API comparison calculates Dice, IoU, precision and recall when a valid ground-truth mask is supplied.

## Data flow

1. The browser sends either one HDF5 file to `/api/predict/hdf5` or four rasters plus an alignment attestation to `/api/predict`.
2. FastAPI enforces file/request size limits and validates HDF5 datasets or raster content.
3. HDF5 image values are cast to float32 and transposed to channels-first, without normalization or resize. Raster mode decodes grayscale, matches dimensions and resizes to 240 x 240.
4. Inputs preserve FLAIR, T1, T1ce, T2 order.
5. The strictly loaded model runs in evaluation and inference mode; sigmoid and the configured threshold produce the binary mask.
6. HDF5 masks, when present, are converted with `np.any(mask > 0, axis=-1)` for three-channel masks.
7. The backend returns PNG visualizations; HDF5 results include per-sample overlap and classification metrics when ground truth exists.
8. The frontend validates the response and displays the returned sample result.

## Model contract

- Input: `(batch, 4, 240, 240)`.
- Channel order: FLAIR, T1, T1ce, T2.
- Model output: `(batch, 1, 240, 240)`.
- Mask: Boolean or 0/1 pixels from configured threshold.
- Display: PNG base64 strings.

The checkpoint has 7,766,273 parameters. HDF5 input uses `(1, 4, 240, 240)`, float32, no normalization, and a 0.5 probability threshold. The notebook uses strict `> 0.5`, while runtime uses `>= 0.5`; this only affects values exactly at the boundary.

## Deployment boundaries

The React frontend is deployable as static Vite output with `VITE_API_URL`. FastAPI is configured for Docker/Render and copies the checkpoint to `/app/models/best_unet_brats2020.pth`. Cloud deployment has not been tested; see `docs/DEPLOYMENT.md`.
