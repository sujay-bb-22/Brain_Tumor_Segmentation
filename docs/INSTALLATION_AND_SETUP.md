# Installation and Setup

## Prerequisites

- Python 3.10 or newer for the backend.
- Node.js 20 or newer and npm for the frontend.
- Windows PowerShell examples below use the repository's current environment layout.
- A PyTorch CPU or CUDA installation appropriate for the development machine.
- Docker is optional and is not required for local Python/npm execution.

## Backend setup

From the repository root:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend/requirements.txt
Copy-Item backend/.env.example backend/.env
```

Start the API:

```powershell
python -m uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000
```

Development URLs:

- API root: `http://127.0.0.1:8000/`
- Swagger: `http://127.0.0.1:8000/docs`
- ReDoc: `http://127.0.0.1:8000/redoc`
- Health: `http://127.0.0.1:8000/health`
- Liveness: `http://127.0.0.1:8000/health/live`
- Readiness: `http://127.0.0.1:8000/health/ready`

## Frontend setup

```powershell
cd frontend
npm ci
Copy-Item .env.example .env
npm run dev
```

Open `http://127.0.0.1:5173/`.

The frontend default API URL is `http://localhost:8000`; production builds require `VITE_API_URL`.

## Environment variables

Backend variables are documented in `backend/.env.example`:

| Variable | Development default | Purpose |
|---|---|---|
| `APP_ENV` | `development` | Enables development documentation routes outside production |
| `API_HOST` | `127.0.0.1` | Uvicorn bind address |
| `API_PORT` | `8000` | Uvicorn port |
| `CORS_ORIGINS` | localhost origins | Comma-separated allowed frontend origins |
| `MAX_UPLOAD_BYTES` | `10485760` | Per-file size limit |
| `MAX_IMAGE_PIXELS` | `16777216` | Per-image pixel limit |
| `MODEL_INFERENCE_ENABLED` | `true` | Inference enable switch; local checkpoint is available |
| `MODEL_CHECKPOINT_PATH` | `models/best_unet_brats2020.pth` | Workspace-root trained checkpoint |
| `MODEL_ARCHITECTURE_VERIFIED` | `true` | Notebook architecture verification gate |
| `MODEL_PREPROCESSING_VERIFIED` | `true` | Training preprocessing verification gate |
| `MODEL_BASE_CHANNELS` | `32` | Trained U-Net base channel count |
| `MODEL_DEVICE` | `auto` | `auto`, `cpu`, or `cuda` |
| `MODEL_NORMALIZATION` | `none` | `minmax`, `zscore`, or `none`; BraTS HDF5 inference uses `none` |
| `MODEL_OUTPUT_IS_LOGITS` | `true` | Applies sigmoid if true |
| `MODEL_THRESHOLD` | `0.5` | Binary threshold in `[0, 1]` |

Frontend:

- `VITE_API_URL=http://localhost:8000`

## Docker setup

Docker is optional for local execution:

```powershell
docker compose up --build
```

The compose file mounts workspace `models/` read-only at `/app/models` and starts with inference enabled using the verified checkpoint configuration.

## Verification commands

Backend:

```powershell
python -m pytest backend/tests -q
python -m compileall -q backend/app backend/tests
python -m pip check
```

Frontend:

```powershell
cd frontend
npm test
npm run build
npm run lint
npm audit --omit=dev
```

## Common setup issue

If port 8000 is occupied, stop the existing backend or start Uvicorn on another free port and set `VITE_API_URL` to that URL before starting the frontend.
