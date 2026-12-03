# Phase 10.2 Publication Inventory

**Review date:** 2026-12-03  
**Scope:** Project files were inventoried only within the current Brain Tumor workspace. The parent Git configuration was inspected read-only to verify isolation; no external project/data files were searched or copied.  
**Publication decision:** Source code and configuration are candidates after final review. Raw MRI data, derived visual evidence, embedded notebook output, and historical machine-specific reports should remain local or be sanitized/cleared for redistribution first.

## 1. Git and Workspace State

- Git root: current Brain Tumor workspace.
- Branch: `main`; remotes: none; tracked files: 0; staged files: 0; commit count: 0.
- Workspace `.git/config` contains only ordinary `core.*` settings. There is no `.gitmodules`, remote, custom `core.hooksPath`, active hook, or commit. `.git/hooks/` contains only Git's `.sample` templates.
- The parent user-profile repository was not modified; its config hash remained unchanged during this review. The project worktree does not inherit the parent's local repository config. Standard system/global Git settings still apply (global user identity/LFS filter and system credential helper); no credentials were printed or changed.
- `git check-ignore` confirms `models/best_unet_brats2020.pth` is trackable, while HDF5 samples, evidence PNGs, `.env`, and credential paths are ignored. Nothing was staged or committed.

## 2. Classification Summary

| Classification | Recommendation |
|---|---|
| Required for GitHub application source | Include the backend/frontend source, tests, lockfiles, configs and current public docs listed below. No file has been staged. |
| Required for Docker/Render inference | Include the backend files, `backend/requirements.txt`, Docker/Render configuration and the exact trained checkpoint. The Dockerfile copies only that checkpoint into the image. |
| Local-only | Git internals, virtual environments, caches, `node_modules`, build output, temporary files and machine-specific runtime state. |
| Sensitive or potentially restricted | Genuine MRI HDF5 samples, MRI-derived images/screenshots, the full training-data split metadata until reviewed, checkpoint redistribution rights, and notebooks with embedded image outputs. |
| Generated | Training/prediction plots, validation PNGs, JSON/CSV result evidence, pytest caches, Python bytecode and Vite build output. Preserve locally; do not stage by default. |
| Manual review | Notebook/output data, metric provenance, dataset/checkpoint attribution and license, historical phase reports containing personal paths, and any screenshot/MRI material. |

## 3. Proposed GitHub Source Inventory

These files are required or useful for a reproducible application source repository. Their inclusion is proposed, not staged.

### Root source/configuration

| Exact relative path | Reason |
|---|---|
| `.gitignore` | Excludes local data, generated evidence, caches and credentials; permits only the required checkpoint. |
| `.dockerignore` | Keeps raw data/evidence out of the image build context while allowing the checkpoint. |
| `.env.example` | Local development example values; uses localhost only for local development. |
| `Dockerfile` | Backend image build and checkpoint copy/guard. |
| `docker-compose.yml` | Local backend container workflow. |
| `render.yaml` | Render backend Blueprint; requires actual frontend CORS origin to be configured. |
| `README.md` | Project scope, setup, APIs, limitations and validation evidence summary. |

### Backend source and tests

| Exact relative path | Reason |
|---|---|
| `backend/__init__.py` | Python package marker. |
| `backend/app/__init__.py` | Python package marker. |
| `backend/app/api/routes.py` | Prediction, HDF5 validation/comparison and image preview API. |
| `backend/app/api/.gitkeep` | Empty directory placeholder; optional. |
| `backend/app/core/__init__.py` | Python package marker. |
| `backend/app/core/config.py` | Runtime settings and checkpoint path resolution. |
| `backend/app/core/.gitkeep` | Empty directory placeholder; optional. |
| `backend/app/inference.py` | Model execution, thresholding and visualizations. |
| `backend/app/main.py` | FastAPI startup, CORS, size limits and health endpoints. |
| `backend/app/model.py` | Notebook-matched 2D U-Net architecture. |
| `backend/app/model/.gitkeep` | Empty directory placeholder; optional. |
| `backend/app/model_loader.py` | Strict checkpoint loader and readiness. |
| `backend/app/preprocessing.py` | Raster/HDF5 preprocessing and validation. |
| `backend/app/schemas/.gitkeep` | Empty directory placeholder; optional. |
| `backend/app/services/.gitkeep` | Empty directory placeholder; optional. |
| `backend/requirements.txt` | Backend runtime and test dependencies. |
| `backend/README.md` | Backend setup, model contract and API summary. |
| `backend/models/README.md` | Checkpoint path and packaging instructions. |
| `backend/.env.example` | Local backend settings template; contains no secret. |
| `backend/.env.production.example` | Production settings template; placeholder frontend origin only. |
| `backend/tests/__init__.py` | Test package marker. |
| `backend/tests/conftest.py` | Test settings and fixtures. |
| `backend/tests/test_api.py` | API validation and inference behavior tests. |
| `backend/tests/test_inference.py` | Inference/visual output tests. |
| `backend/tests/test_model.py` | Model shape and input contract tests. |
| `backend/tests/test_model_loader.py` | Strict loading and unavailable-model tests. |
| `backend/tests/test_preprocessing.py` | Preprocessing contract tests. |
| `backend/tests/.gitkeep` | Empty directory placeholder; optional. |

### Frontend source and configuration

| Exact relative path | Reason |
|---|---|
| `frontend/package.json` | Frontend dependencies and test/build/lint commands. |
| `frontend/package-lock.json` | Reproducible npm dependency resolution. |
| `frontend/index.html` | Vite application entry document. |
| `frontend/vite.config.ts` | Vite development/build configuration. |
| `frontend/tsconfig.json` | TypeScript configuration. |
| `frontend/tailwind.config.ts` | Tailwind configuration. |
| `frontend/postcss.config.js` | PostCSS configuration. |
| `frontend/eslint.config.js` | Lint configuration. |
| `frontend/vercel.json` | Vercel SPA/build configuration. |
| `frontend/.env.example` | Local `VITE_API_URL` example. |
| `frontend/.env.production.example` | Production API URL placeholder; replace with deployed backend URL. |
| `frontend/src/App.tsx` | App composition/navigation. |
| `frontend/src/main.tsx` | React entry point. |
| `frontend/src/styles.css` | Application styling. |
| `frontend/src/vite-env.d.ts` | Vite environment typing. |
| `frontend/src/components/Layout.tsx` | Shell and navigation. |
| `frontend/src/components/ResultsViewer.tsx` | Raster prediction visualizations/metrics. |
| `frontend/src/components/Status.tsx` | Status, error and loading views. |
| `frontend/src/components/Uploads.tsx` | Four-modality upload controls. |
| `frontend/src/components/.gitkeep` | Empty directory placeholder; optional. |
| `frontend/src/hooks/useAnalysis.ts` | Four-raster prediction state. |
| `frontend/src/hooks/useApiStatus.ts` | Health polling. |
| `frontend/src/hooks/useDatasetAnalysis.ts` | HDF5 upload, prediction and result state. |
| `frontend/src/hooks/useSingleImageAnalysis.ts` | Preview-only single-image state. |
| `frontend/src/hooks/.gitkeep` | Empty directory placeholder; optional. |
| `frontend/src/pages/AnalysisPage.tsx` | Raster analysis page. |
| `frontend/src/pages/DashboardPage.tsx` | Overview and labeled original test metrics. |
| `frontend/src/pages/DatasetAnalysisPage.tsx` | HDF5 workflow page implementation. |
| `frontend/src/pages/DualInputPage.tsx` | Active HDF5/single-image mode and HDF5 result UI. |
| `frontend/src/pages/ModelPage.tsx` | Model/readiness information. |
| `frontend/src/pages/.gitkeep` | Empty directory placeholder; optional. |
| `frontend/src/services/api.ts` | API URL, typed requests and response validation. |
| `frontend/src/services/api.test.ts` | Frontend service/file validation tests. |
| `frontend/src/services/.gitkeep` | Empty directory placeholder; optional. |
| `frontend/src/types/analysis.ts` | Modality/upload types. |
| `frontend/src/types/api.ts` | API, ground-truth and metric types. |
| `frontend/src/types/dataset.ts` | HDF5 workflow types. |
| `frontend/src/types/image.ts` | Preview workflow types. |
| `frontend/src/types/.gitkeep` | Empty directory placeholder; optional. |
| `frontend/src/utils/.gitkeep` | Empty directory placeholder; optional. |
| `frontend/public/.gitkeep` | Empty static assets placeholder; optional. |

### Documentation proposed for publication

| Exact relative path | Review note |
|---|---|
| `docs/API_DOCUMENTATION.md` | Current endpoint and metric contracts. |
| `docs/ARCHITECTURE.md` | Current backend/frontend/model flow. |
| `docs/DEPLOYMENT.md` | Current Vercel/Render setup; contains explicit generic placeholders only. |
| `docs/DEVELOPMENT_ROADMAP.md` | Current status and remaining work. |
| `docs/INSTALLATION_AND_SETUP.md` | Local setup and environment variables. |
| `docs/LIMITATIONS_AND_FUTURE_WORK.md` | Limitations and non-clinical scope. |
| `docs/MODEL_DOCUMENTATION.md` | Verified model/data contract and metrics provenance. |
| `docs/MODEL_INTEGRATION.md` | Verified checkpoint and preprocessing contract. |
| `docs/PROJECT_OVERVIEW.md` | Scope and implementation status. |
| `docs/TESTING.md` | Test commands/results and coverage notes. |
| `docs/USER_GUIDE.md` | User-facing input workflows and interpretation. |
| `docs/PHASE_10_2_PUBLICATION_INVENTORY.md` | This relative-path inventory; intended for review. |

`docs/PHASE_10_PROJECT_AUDIT.md` and `docs/PHASE_10_1_REMEDIATION_REPORT.md` contain machine-specific absolute paths and should remain local or be sanitized before publication. Their findings are historical records; do not silently rewrite them as if the original audit state were different.

## 4. Docker/Render Required Inventory

The backend image uses only the backend package, Python requirements and trained checkpoint. The frontend is a separate Vercel/static build.

| Exact relative path | Deployment role |
|---|---|
| `Dockerfile` | Copies backend and the one checkpoint into the image; build guard checks file presence. |
| `.dockerignore` | Includes only the required checkpoint while excluding envs, data, evidence and frontend artifacts. |
| `backend/requirements.txt` | Runtime dependency installation. |
| `backend/__init__.py` | Backend package. |
| `backend/app/__init__.py` | App package. |
| `backend/app/api/routes.py` | API routes. |
| `backend/app/api/.gitkeep` | Empty package directory placeholder; optional. |
| `backend/app/core/__init__.py` | Core package. |
| `backend/app/core/config.py` | Reads production settings/path. |
| `backend/app/core/.gitkeep` | Empty directory placeholder; optional. |
| `backend/app/inference.py` | Trained-model inference. |
| `backend/app/main.py` | Uvicorn/FastAPI startup and readiness. |
| `backend/app/model.py` | Fixed trained architecture. |
| `backend/app/model/.gitkeep` | Empty directory placeholder; optional. |
| `backend/app/model_loader.py` | Strict checkpoint load. |
| `backend/app/preprocessing.py` | Input validation and preparation. |
| `backend/app/schemas/.gitkeep` | Empty directory placeholder; optional. |
| `backend/app/services/.gitkeep` | Empty directory placeholder; optional. |
| `models/best_unet_brats2020.pth` | Required actual trained weights, copied to `/app/models/best_unet_brats2020.pth`. |
| `render.yaml` | Render service, health path and environment variables. |
| `frontend/vercel.json` | Separate static frontend routing/build config. |
| `frontend/package.json`, `frontend/package-lock.json`, `frontend/**` | Separate Vercel frontend build, not copied into the backend image. |

`docker-compose.yml` is for local testing, not required by Render. No Docker build has been run because Docker is unavailable in this environment.

## 5. Local-Only, Sensitive, Generated, and Manual-Review Files

### Local-only and caches

| Exact relative path/pattern | Reason |
|---|---|
| `.git/` | Local repository metadata; never publish its contents as project files. |
| `.git/config` | Local-only core settings; no remote is configured. |
| `.git/hooks/*.sample` | Default sample hooks; no active hook files. |
| `.git/info/exclude` | Local repository ignore metadata. |
| `.venv/` | Python environment; large and platform-specific. |
| `.pytest_cache/` | Generated test cache. |
| `backend/**/__pycache__/` | Generated Python bytecode. |
| `frontend/node_modules/` | Generated npm dependencies. |
| `frontend/dist/` | Generated production build output. |
| `frontend/coverage/`, `coverage/`, `dist/`, `build/` | Generated coverage/build outputs. |
| `**/tmp/`, `**/temp/`, `**/uploads/`, `*.tmp`, `*.part` | Temporary upload/runtime output. |
| Actual `.env` files | None were found; keep any future local `.env` private. |
| `kaggle.json` | Not present. The notebook requests a user upload for Kaggle authentication; do not add the credential file. |

The local Git config contains no remote, include, custom hook path or submodule config. Standard Git system/global settings remain active (user identity, credential helper and Git LFS filter); no credential values were displayed.

### Raw samples and sensitive/derived MRI data: do not publish

| Exact relative path | Classification and reason |
|---|---|
| `validation samples/volume_1_slice_2.h5` | Real MRI HDF5, previously found empty; still restricted data. |
| `validation samples/volume_100_slice_102.h5` | Genuine BraTS HDF5 image/mask; raw medical dataset sample. |
| `validation samples/volume_101_slice_31.h5` | Genuine BraTS HDF5 image/mask; raw medical dataset sample. |
| `validation samples/volume_102_slice_101.h5` | Genuine BraTS HDF5 image/mask; raw medical dataset sample. |
| `validation samples/volume_103_slice_100.h5` | Genuine BraTS HDF5 image/mask; raw medical dataset sample. |
| `validation samples/volume_104_slice_100.h5` | Genuine BraTS HDF5 image/mask; raw medical dataset sample. |
| `validation samples/sample_validation_manifest.csv` | Derived sample metadata/checksums; keep with local validation data unless redistribution terms are reviewed. |

No separate full BraTS dataset, archive, or `testing samples/` folder was present. Git/Docker patterns exclude `.h5`, `.hdf5`, common dataset/archive formats, `validation samples/`, and nested `data`/`datasets`/`BraTS2020_training_data` directories.

### Training artifacts and notebook outputs: manual review before publication

| Exact relative path | Classification and reason |
|---|---|
| `training artifacts/Untitled0.ipynb` | Training source is useful provenance, but contains 19 cells, 90 saved outputs and 13 embedded PNG outputs, Colab paths and code that asks for a Kaggle credential upload. No Windows user path or common token pattern was found; inspect embedded MRI outputs and licensing before release. |
| `training artifacts/eda_summary.json` | Derived dataset statistics; confirm provenance/redistribution suitability. |
| `training artifacts/patient_level_splits.csv` | Dataset-derived volume IDs and split membership; review source data terms before publication. |
| `training artifacts/test_metrics.json` | Original test-set metrics; include only with attribution and explicit distinction from the five-sample validation. |
| `training artifacts/predictions/test_prediction_visualizations.png` | Generated MRI/prediction imagery; derived medical image content, do not publish by default. |
| `training artifacts/training curves/training_curves.png` | Generated training graphic; review embedded labels/content and provenance. |

The notebook contains the Kaggle dataset identifier `awsaf49/brats2020-training-data` and paths under `/content/brain_tumor_project` / Google Drive. The workspace does not document a dataset license, official citation, or permission to redistribute the dataset, sample files, embedded MRI outputs, or derived visualizations. Do not infer permission from the Kaggle reference.

### Validation evidence: local-only; preserve but do not publish by default

All files below are generated from genuine HDF5 samples, include real MRI imagery or machine-specific metadata, and are excluded by `validation evidence/` ignore rules.

`validation evidence/phase_9_3/`:

- `validation evidence/phase_9_3/api_response.json`
- `validation evidence/phase_9_3/frontend_real_hdf5_workflow.png`
- `validation evidence/phase_9_3/ground_truth.png`
- `validation evidence/phase_9_3/mri.png`
- `validation evidence/phase_9_3/overlay.png`
- `validation evidence/phase_9_3/phase_9_3_real_sample_4_view.png`
- `validation evidence/phase_9_3/prediction.png`
- `validation evidence/phase_9_3/probability.png`
- `validation evidence/phase_9_3/sample_identification.json`
- `validation evidence/phase_9_3/sample_identification.png`

`validation evidence/phase_9_3_4/`:

- `validation evidence/phase_9_3_4/frontend_invalid_file_error.png`
- `validation evidence/phase_9_3_4/frontend_volume_102_slice_101.png`
- `validation evidence/phase_9_3_4/inference_environment.json`
- `validation evidence/phase_9_3_4/validation_results.csv`
- `validation evidence/phase_9_3_4/validation_summary.json`
- `validation evidence/phase_9_3_4/volume_100_slice_102_ground_truth.png`
- `validation evidence/phase_9_3_4/volume_100_slice_102_ground_truth_overlay.png`
- `validation evidence/phase_9_3_4/volume_100_slice_102_mri.png`
- `validation evidence/phase_9_3_4/volume_100_slice_102_prediction.png`
- `validation evidence/phase_9_3_4/volume_100_slice_102_prediction_overlay.png`
- `validation evidence/phase_9_3_4/volume_101_slice_31_ground_truth.png`
- `validation evidence/phase_9_3_4/volume_101_slice_31_ground_truth_overlay.png`
- `validation evidence/phase_9_3_4/volume_101_slice_31_mri.png`
- `validation evidence/phase_9_3_4/volume_101_slice_31_prediction.png`
- `validation evidence/phase_9_3_4/volume_101_slice_31_prediction_overlay.png`
- `validation evidence/phase_9_3_4/volume_102_slice_101_ground_truth.png`
- `validation evidence/phase_9_3_4/volume_102_slice_101_ground_truth_overlay.png`
- `validation evidence/phase_9_3_4/volume_102_slice_101_mri.png`
- `validation evidence/phase_9_3_4/volume_102_slice_101_prediction.png`
- `validation evidence/phase_9_3_4/volume_102_slice_101_prediction_overlay.png`
- `validation evidence/phase_9_3_4/volume_103_slice_100_ground_truth.png`
- `validation evidence/phase_9_3_4/volume_103_slice_100_ground_truth_overlay.png`
- `validation evidence/phase_9_3_4/volume_103_slice_100_mri.png`
- `validation evidence/phase_9_3_4/volume_103_slice_100_prediction.png`
- `validation evidence/phase_9_3_4/volume_103_slice_100_prediction_overlay.png`
- `validation evidence/phase_9_3_4/volume_104_slice_100_ground_truth.png`
- `validation evidence/phase_9_3_4/volume_104_slice_100_ground_truth_overlay.png`
- `validation evidence/phase_9_3_4/volume_104_slice_100_mri.png`
- `validation evidence/phase_9_3_4/volume_104_slice_100_prediction.png`
- `validation evidence/phase_9_3_4/volume_104_slice_100_prediction_overlay.png`

The Phase 9.3.4 CSV/JSON evidence includes workstation-specific absolute paths. The two historical phase reports below also contain local paths; sanitize or exclude them before public publication:

- `docs/PHASE_10_PROJECT_AUDIT.md`
- `docs/PHASE_10_1_REMEDIATION_REPORT.md`

## 6. Checkpoint and Threshold Review

### Checkpoint

- Exact file: `models/best_unet_brats2020.pth`.
- Size: `93,338,355` bytes, approximately 89 MiB. This is below GitHub's 100 MiB hard per-file limit and above the 50 MiB warning threshold.
- SHA-256: `45F367CF045437E18AA3F4B685F97192F133DBE597E55FC495BE437E16876D72`.
- One `.pth` file was found in the workspace; no duplicate or obsolete checkpoint was found.
- `.gitignore` allows only this exact checkpoint; `.dockerignore` re-includes it; Docker copies it to `/app/models/best_unet_brats2020.pth` and checks it is non-empty.
- README documents the required path and use by local/Docker inference, but there is no public download URL or documented redistribution license. The checkpoint came with the current project workspace. Confirm rights/provenance before public distribution. Git LFS is an option if repo policy/quota favors it.
- Docker was unavailable, so actual image inclusion was verified statically, not by inspecting a built image.

### Threshold discrepancy experiment

The original notebook uses `torch.sigmoid(logits) > 0.5`; runtime uses `probabilities >= 0.5`. I loaded the existing checkpoint strictly, used the existing `ModelManager` and HDF5 preprocessing, ran read-only inference on the five existing samples, and wrote no files.

| Sample | Probability values exactly 0.5 | Pixels `>= 0.5` | Pixels `> 0.5` | Saved baseline mask matches runtime |
|---|---:|---:|---:|---|
| `volume_100_slice_102.h5` | 0 | 1,177 | 1,177 | Yes |
| `volume_101_slice_31.h5` | 0 | 6 | 6 | Yes |
| `volume_102_slice_101.h5` | 0 | 1,027 | 1,027 | Yes |
| `volume_103_slice_100.h5` | 0 | 7 | 7 | Yes |
| `volume_104_slice_100.h5` | 0 | 1,604 | 1,604 | Yes |

For these five samples there are no exact-0.5 pixels, so the two conventions change zero mask pixels and leave their saved baseline metrics unchanged. For exact-boundary pixels on future inputs, `>=` would include ties and `>` would exclude them. Recommend using strict `>` in any future approved inference change because that matches the original notebook; no inference code or baseline evidence was changed in this review.

## 7. Public Documentation Review

- No personal Windows path remains in `README.md` or `docs/DEPLOYMENT.md`; local commands now use repository-relative paths.
- Localhost URLs remain only in clearly labeled development/local-run examples. `VITE_API_URL` and CORS production examples are explicitly placeholders/configuration inputs, not production URLs.
- README/dashboard values are labeled as original test-artifact metrics and distinguished from single-sample metrics. The app does not claim diagnosis or clinical readiness.
- Missing provenance items: no explicit BraTS dataset citation/license or checkpoint redistribution license is recorded. The notebook references a Kaggle dataset ID but does not establish licensing permission. Obtain authoritative attribution/license terms before publishing data or derived images.
- `docs/PHASE_10_PROJECT_AUDIT.md`, `docs/PHASE_10_1_REMEDIATION_REPORT.md`, and evidence JSON/CSV files retain local absolute paths. They are classified local/manual-review above and are ignored by Git; do not force-add them without sanitizing.

## 8. Deployment Prerequisites

Static configuration is aligned: Render/Docker use the one checkpoint at `/app/models/best_unet_brats2020.pth`, CPU inference, `MODEL_NORMALIZATION=none`, threshold `0.5`, strict loading and `/health/ready`. Vercel requires `VITE_API_URL`; Render requires the exact frontend origin in `CORS_ORIGINS`. Upload limits and temporary handling are unchanged.

Still requires real deployment verification:

- Build the Docker image and confirm the checkpoint copy/build guard succeeds.
- Start the built image and verify `/health/ready` reports strict model loading success.
- Send one non-sensitive permitted HDF5 sample through the deployed endpoint.
- Deploy the frontend with its actual API URL and verify CORS/browser requests.
- Measure Render memory, cold-start and CPU latency on the selected instance.
- Verify artifact provenance/redistribution terms and any Git LFS/download behavior used by CI.

No deployment was performed.

## 9. Commands and Checks

- Git state: `git rev-parse --show-toplevel`, `git branch --show-current`, `git remote`, `git ls-files`, `git diff --cached --name-only`; root is the workspace, branch `main`, zero remotes/tracked/staged files.
- Backend: `python -m pytest backend/tests -q` using Python 3.11.9 — **37 passed**.
- Frontend: `npm test` — **8 passed**; `npm run build` — **passed**; `npm run lint` — **passed**.
- Threshold review: read-only Python 3.11 script using the actual `ModelManager`, checkpoint, preprocessing and existing five HDF5 files; exact tie count was zero for each sample and saved baseline masks matched.
- Docker: not run, because Docker is not installed. Render: not deployed.
