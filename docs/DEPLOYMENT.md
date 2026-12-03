# Deployment Guide

## Recommended architecture

Use two independently deployed services:

1. **Vercel** or another static host for the React/Vite frontend.
2. **Render** or a Docker-capable host for the FastAPI backend.

This keeps frontend builds small and allows the backend to run the PyTorch container independently. The backend and frontend communicate through `VITE_API_URL` and exact CORS origins.

The real checkpoint and training contract have been verified locally. Production inference is configured on CPU with strict checkpoint loading. Deployment is not yet verified; complete the build and smoke-test checklist below before relying on a hosted service.

## Current deployment status

Deployment artifacts are prepared, but no hosting account or credentials are available. Nothing has been deployed.

The current project has:

- The trained checkpoint at `models/best_unet_brats2020.pth`.
- A notebook-matched U-Net and verified HDF5 preprocessing contract.
- Local real-sample inference evidence and strict model loading.
- Docker and Compose configuration aligned to `/app/models/best_unet_brats2020.pth`.
- No Render deployment or target-instance memory verification yet.

## Hosting limitations

### Vercel frontend

Suitable for the React build and generally practical on a free account for this project.

Limitations:

- Set `VITE_API_URL` to the deployed backend URL before building.
- SPA routing must use [frontend/vercel.json](../frontend/vercel.json).
- Preview deployments will use separate URLs unless each preview origin is added to backend CORS configuration.
- Vercel is not suitable for the FastAPI/PyTorch process.

### Render backend

Docker hosting is practical for a project demo, but a free tier may be insufficient for a real PyTorch inference service.

Limitations:

- Free web services can sleep after inactivity and incur cold-start delay.
- Free-tier memory may be too small for importing PyTorch and loading a U-Net checkpoint.
- Image/build storage and build minutes are limited.
- Ephemeral filesystem storage does not preserve uploads or manually copied model files across deploys.
- Docker image size and dependency download time may approach service limits.
- Paid memory, persistent disk, and GPU resources are required for a checkpoint if the free limits are insufficient.
- Verify Render's current free limits in the Render dashboard before relying on the service.

### Docker elsewhere

Docker works on a VM or dedicated container host with enough memory and disk. The image includes `models/best_unet_brats2020.pth` at `/app/models/best_unet_brats2020.pth`; the Docker build has a non-empty-file guard. `.dockerignore` explicitly re-includes this one checkpoint and excludes raw MRI/validation artifacts.

A project-scale CPU deployment may need roughly 1-2 GB for container overhead and PyTorch; the exact requirement depends on the checkpoint, base channels, workers, and host allocator. Measure before claiming a free-tier fit.

### Checkpoint storage

The required checkpoint is 93,338,355 bytes (about 89 MiB): below GitHub's 100 MiB individual-file limit but above its 50 MiB warning threshold. The project `.gitignore` permits this exact file while keeping other weight files and all raw data excluded. Git LFS or private artifact storage is also suitable if repository size/bandwidth policy requires it.

Use one of these patterns:

- Local Docker: build from the workspace root with the checkpoint present; Compose can bind mount `./models` to `/app/models:ro`.
- Render: the Blueprint builds the checkpoint into the image from the same root build context. Confirm Git LFS smudging or artifact retrieval if an alternative storage method is selected.
- VM: package the checkpoint at `/app/models/best_unet_brats2020.pth` or explicitly set `MODEL_CHECKPOINT_PATH` to its actual path.
- Cloud object storage: use a private, authenticated startup download and verify its recorded SHA-256 before loading.

Never expose MRI data or private checkpoint objects through a public download URL.

## Environment variables

Backend:

- `APP_ENV=production`
- `API_HOST=0.0.0.0`
- `API_PORT=8000`
- `CORS_ORIGINS=https://your-project.vercel.app`
- `MAX_UPLOAD_BYTES=10485760`
- `MAX_IMAGE_PIXELS=16777216`
- `MODEL_INFERENCE_ENABLED=true`
- `MODEL_CHECKPOINT_PATH=/app/models/best_unet_brats2020.pth`
- `MODEL_ARCHITECTURE_VERIFIED=true`
- `MODEL_PREPROCESSING_VERIFIED=true`
- `MODEL_DEVICE=cpu`
- `MODEL_NORMALIZATION=none`
- `MODEL_OUTPUT_IS_LOGITS=true`
- `MODEL_THRESHOLD=0.5`

Frontend:

- `VITE_API_URL=https://your-backend.example.com`

Use [backend/.env.production.example](../backend/.env.production.example) and [frontend/.env.production.example](../frontend/.env.production.example).

## Docker build and run

Build:

```powershell
# Run from the repository root.
docker build -t brain-tumor-api:latest .
```

Run with the included trained checkpoint:

```powershell
docker run --rm -p 8000:8000 `
  -e APP_ENV=production `
  -e CORS_ORIGINS=http://localhost:5173 `
  -e MODEL_INFERENCE_ENABLED=true `
  -e MODEL_CHECKPOINT_PATH=/app/models/best_unet_brats2020.pth `
  brain-tumor-api:latest
```

Run the complete local container stack:

```powershell
docker compose up --build
```

The Compose file mounts the workspace root `models/` read-only at `/app/models`, matching the container path. The checkpoint must exist locally for Compose startup.

Test:

```powershell
Invoke-RestMethod -Uri http://127.0.0.1:8000/health/live
Invoke-RestMethod -Uri http://127.0.0.1:8000/health
Invoke-RestMethod -Uri http://127.0.0.1:8000/health/ready
```

Swagger and ReDoc are disabled when `APP_ENV=production`. Re-enable them only for development or a protected environment.

## Vercel frontend deployment

Accounts required:

- A Vercel account.
- GitHub, GitLab, or Bitbucket access if deploying through Git.

Steps:

1. Push the repository to a Git host.
2. Import the project in Vercel.
3. Set the root directory to `frontend`.
4. Set framework preset to Vite.
5. Set `VITE_API_URL` to the deployed backend URL.
6. Build and deploy.
7. Add the exact Vercel origin, including `https://`, to backend `CORS_ORIGINS`.
8. Redeploy the backend after CORS changes.

CLI option:

```powershell
Set-Location frontend
npm ci
npm run build
npx vercel
```

The Vercel CLI requires an account login and should not be run without credentials or explicitly with paid features.

## Render backend deployment

Accounts required:

- A Render account.
- A Git host account connected to Render.
- Optional paid persistent storage or larger instance only if the model requires it.

Steps:

1. Push the repository to Git.
2. In Render, select **New > Blueprint** and point it at [render.yaml](../render.yaml).
3. Supply `CORS_ORIGINS` with the exact Vercel frontend origin.
4. The current Blueprint enables inference with the verified contract and CPU device; confirm these settings and the checkpoint file in the built image before deployment.
5. Deploy the Docker service.
6. Confirm the startup model health is ready and strict load succeeded.
7. Test `/health/live`, `/health`, `/health/ready`, and a permitted non-sensitive HDF5 sample. `/docs` is disabled in production.

The Render Blueprint uses `/health/ready`, so a missing or incompatible checkpoint prevents the service from reporting ready. No Render deployment has been run as part of this project phase.

## Frontend production build

From the repository:

```powershell
Set-Location frontend
Copy-Item .env.production.example .env.production
# Replace the placeholder backend URL in .env.production
npm ci
npm run build
npm run lint
npm test
```

Do not publish `.env.production`; the repository pattern ignores `.env*` except examples.

## Enabling real inference

Before each production release, verify:

1. The checkpoint state-dict format and architecture.
2. Channel order and training preprocessing.
3. Resizing behavior.
4. Normalization behavior.
5. Output activation.
6. Evaluation threshold.
7. Strict load, real test upload, output dimensions, and service memory use.

The backend will remain at HTTP 503 until these conditions pass.

## Security checklist

- No API secrets are required for normal operation.
- Keep checkpoints private.
- Set exact CORS origins; do not use `*` with credentials.
- Do not upload patient-identifiable scans.
- Do not log uploaded image contents or checkpoint credentials.
- Keep production Swagger/ReDoc disabled unless protected.
- Add HTTPS at the frontend/backend provider layer.
- Keep request and image size limits enabled.
