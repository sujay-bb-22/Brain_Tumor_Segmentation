# Phase 10.1 Remediation Report

**Date:** 2026-12-03  
**Workspace:** `C:\Users\sujay\OneDrive\Desktop\Brain Tumor`  
**Status:** Remediation completed; no commit, push, or deployment performed.

## 1. Issues Fixed

- Isolated Git state is present at the Brain Tumor workspace root; branch is `main`, with no remote, tracked files, or staged files. Parent repository configuration was left unchanged.
- Git and Docker ignore policies now exclude Python/Node caches, environment files, raw HDF5/medical data, validation samples/evidence, generated MRI figures, training plots, temporary uploads, local credentials, and build outputs.
- The exact inference checkpoint is explicitly allowed through both ignore files; other model files remain excluded.
- Docker now copies the checkpoint to `/app/models/best_unet_brats2020.pth` and fails the image build if the file is absent or empty.
- Render now uses that same checkpoint path, enables inference with verified model/preprocessing flags, CPU device, `MODEL_NORMALIZATION=none`, threshold `0.5`, and `/health/ready`.
- HDF5 responses now include sample precision and recall when a valid ground-truth mask is supplied. The existing binary masks, threshold, Dice, and IoU behavior were not changed.
- README, API, model, architecture, setup, user, testing, roadmap, limitations, and deployment documentation were corrected to match the verified local implementation.

## 2. Files Modified and Created

Configuration and packaging:

- `.gitignore`
- `.dockerignore`
- `.env.example`
- `Dockerfile`
- `render.yaml`

Backend and tests:

- `backend/app/api/routes.py`
- `backend/app/main.py` (OpenAPI description only)
- `backend/tests/test_api.py`

Frontend:

- `frontend/src/types/api.ts`
- `frontend/src/services/api.ts`
- `frontend/src/pages/DualInputPage.tsx`

Documentation:

- `README.md`
- `backend/README.md`
- `backend/models/README.md`
- `docs/API_DOCUMENTATION.md`
- `docs/ARCHITECTURE.md`
- `docs/DEPLOYMENT.md`
- `docs/DEVELOPMENT_ROADMAP.md`
- `docs/INSTALLATION_AND_SETUP.md`
- `docs/LIMITATIONS_AND_FUTURE_WORK.md`
- `docs/MODEL_DOCUMENTATION.md`
- `docs/MODEL_INTEGRATION.md`
- `docs/PROJECT_OVERVIEW.md`
- `docs/TESTING.md`
- `docs/USER_GUIDE.md`
- `docs/PHASE_10_1_REMEDIATION_REPORT.md` (created)

No existing validation evidence, HDF5 sample, checkpoint, or model architecture file was modified. Test/build commands may refresh ignored caches and `frontend/dist`.

## 3. Git Isolation Verification

- The workspace-local `.git` directory was absent at the beginning of the initial audit. Before the guarded `git init` command could run, `.git` appeared; the guard refused to overwrite it. Its repository configuration was inspected read-only.
- `git rev-parse --show-toplevel`: `C:/Users/sujay/OneDrive/Desktop/Brain Tumor`
- Branch: `main`
- Remotes: none
- Tracked files: `0`
- Staged files: `0`
- Parent `C:\Users\sujay\.git\config` SHA-256 remained `05BECDB83BB897F6103C8D91439E2E9092144EDF5B3955A746FCE4975C12BFDC`.
- No files were staged, committed, pushed, or published. The parent repository was not changed.

## 4. Git/Docker Exclusion Verification

`git check-ignore` confirms:

- `models/best_unet_brats2020.pth` is trackable.
- `validation samples/*.h5`, `validation evidence/phase_9_3_4/*.png`, `.env`, and credential files are ignored.
- Environment example files remain trackable in Git and are excluded from the Docker image.

The Docker ignore file explicitly re-includes only `models/best_unet_brats2020.pth`. It excludes the frontend tree, documentation, scripts, training artifacts, raw/validation data, evidence, caches and local env files from the backend image context.

## 5. Checkpoint Path Verification

- Checkpoint: `models/best_unet_brats2020.pth`
- Size: `93,338,355` bytes
- SHA-256: `45F367CF045437E18AA3F4B685F97192F133DBE597E55FC495BE437E16876D72` (unchanged from Phase 9.3.4)
- Docker copy target: `/app/models/best_unet_brats2020.pth`
- Render `MODEL_CHECKPOINT_PATH`: `/app/models/best_unet_brats2020.pth`
- Docker build guard checks that the target exists and is non-empty.
- Existing loader remains strict; architecture, weights and preprocessing were not changed.

Docker is not installed in the current environment. Path/context consistency was checked statically, but no Docker image build was performed.

## 6. Render Configuration Verification

The Render YAML parses successfully and now specifies:

- Inference enabled; architecture and preprocessing verified.
- CPU execution and the verified no-normalization, logits, and 0.5-threshold contract.
- Checkpoint path matching the Docker copy target.
- `/health/ready` as the service health check.
- `CORS_ORIGINS` as a required unsynchronized value; set it to the exact deployed frontend origin.

The frontend production example uses a placeholder backend URL; production must set `VITE_API_URL` to the actual Render service. No Windows path or localhost URL is used in the Render service configuration. No Render deployment, cloud startup, or target-host memory test was performed.

## 7. Metric Implementation Changes

The HDF5 response now includes `sample_precision` and `sample_recall` when ground truth exists:

- `TP`: intersection of the already thresholded prediction and binary ground truth.
- `FP`: predicted positive where ground truth is negative.
- `FN`: predicted negative where ground truth is positive.
- Precision: `TP / (TP + FP)`, or `0.0` if the denominator is zero.
- Recall: `TP / (TP + FN)`, or `0.0` if the denominator is zero.

When no valid ground-truth mask is supplied, all comparison fields are null. Existing Dice/IoU calculations and their both-empty convention remain unchanged. The frontend displays precision and recall only for uploaded samples with ground truth. Tests cover a non-empty all-positive ground truth, empty-ground-truth zero denominators, and missing-ground-truth null metrics.

## 8. Documentation Changes

Updated documentation now describes the notebook-matched 2D U-Net, four modalities and order, HDF5 float32/channels-first/no-normalization path, the checkpoint location, direct `/api/predict/hdf5` behavior, optional mask comparison, local setup, and production environment settings. The five-sample Phase 9.3.4 validation remains explicitly distinct from original test-set metrics. Single JPG/PNG processing is still preview-only. Documentation states that Render and Docker deployment are not yet verified.

## 9. Regression Results

Commands run on 2026-12-03:

- `C:/Users/sujay/AppData/Local/Programs/Python/Python311/python.exe -m pytest backend/tests -q` — **37 passed**.
- `npm test` from `frontend/` — **8 passed**.
- `npm run build` from `frontend/` — **passed**.
- `npm run lint` from `frontend/` — **passed**.

Python 3.11.9 was used because the project `.venv` is Python 3.14.3 and does not contain pytest, Torch, FastAPI or h5py.

## 10. Remaining Deployment Blockers

- Docker is unavailable, so the Dockerfile and checkpoint-in-image guard have not been tested with a real image build.
- No Render deployment has been run. Render CORS must be set to the eventual frontend origin, and target-instance memory/cold-start performance must be measured.
- The workspace Git repository has no tracked files and no remote; review and stage files manually only after publication/privacy review. No staging has been done.
- The checkpoint is 93,338,355 bytes: below GitHub's 100 MiB per-file hard limit but above its 50 MiB warning threshold. Git LFS is an optional alternative depending on repository quota.
- The notebook uses `sigmoid(logits) > 0.5`, while runtime uses `>= 0.5`; this boundary-only difference was documented and left unchanged to avoid changing inference behavior in this metric-only remediation.
- Local absolute paths have been identified in prior validation CSV/JSON; the full `validation evidence/` directory is now ignored. Sanitize those existing files before any manual publication, without altering the preserved baseline evidence.

No Phase 11 work was started. No deployment, retraining, checkpoint modification, architecture change or preprocessing change was performed.
