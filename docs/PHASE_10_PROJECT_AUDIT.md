# Phase 10 Project Audit

**Audit date:** 2026-12-03  
**Workspace:** `C:\Users\sujay\OneDrive\Desktop\Brain Tumor`  
**Assessment:** **NOT READY** for publication or Render inference deployment. Local inference workflows are operational and covered by the Phase 9.3.4 evidence.

## 1. Executive Summary

The project is a 2D BraTS 2020 brain MRI segmentation application using a four-channel U-Net. The current local backend reports `model_status=ready`, strict checkpoint loading succeeded, and the frontend returns HTTP 200. The Phase 9.3.4 evidence records successful real checkpoint inference for five genuine HDF5 samples, with a successful browser workflow for `volume_102_slice_101.h5`.

The local functional baseline is strong, but the project is not ready to publish or deploy inference:

- The workspace has no `.git` directory. Git resolves to `C:\Users\sujay`, outside the project, and reports zero tracked files. Do not use Git operations from this workspace until a correct repository root is established.
- `.dockerignore` excludes `*.pth`, while the Dockerfile copies `models/`. The trained checkpoint is therefore omitted from the Docker build context or its expected contents.
- `render.yaml` disables inference, points to `/app/backend/models/best_unet_brats2020.pth`, and sets unverified/minmax values. The Dockerfile copies the model directory to `/app/models`; even if packaged, the configured Render path is wrong.
- Per-sample HDF5 API/UI results include Dice and IoU but not precision or recall. The Phase 9.3.4 CSV contains those metrics from its validation calculation; this does not mean they are part of the application response.
- Several READMEs and deployment/testing documents still describe the checkpoint as absent, the architecture as provisional, and real HDF5 validation as pending.
- Generated validation summaries contain absolute `C:\Users\sujay\...` paths, and real MRI visualization PNGs are not excluded by `.gitignore` or `.dockerignore`.
- Docker is unavailable in this environment, so no image build was performed. No Render deployment or cloud memory test was performed.

No application source code, checkpoint, model architecture, preprocessing, or Phase 9.3.4 validation evidence was modified during this audit. The intentional project change is this report; running pytest/build may refresh ignored `.pytest_cache`, `__pycache__`, and `frontend/dist` outputs.

## 2. Workspace Inventory

| Area | Contents and purpose |
|---|---|
| `backend/app/main.py` | FastAPI application factory, lifespan/model initialization, CORS, body-size middleware, liveness/readiness/health routes. |
| `backend/app/api/routes.py` | Raster preview/conversion, HDF5 preparation and prediction, raster prediction, request validation, response schemas and visual encodings. |
| `backend/app/core/config.py` | Pydantic Settings, environment loading, CORS parsing, checkpoint path resolution, inference configuration. |
| `backend/app/model.py` | Notebook-matched 2D U-Net architecture. |
| `backend/app/model_loader.py` | Device selection, safe checkpoint deserialization, strict state-dictionary loading, model readiness state. |
| `backend/app/preprocessing.py` | Raster decoding/resizing and four-modality HDF5 tensor validation/preparation. |
| `backend/app/inference.py` | Evaluation/inference-mode model call, sigmoid, binary threshold, prediction images and inference timing. |
| `backend/app/schemas/`, `backend/app/services/`, `backend/app/model/` | Package directories present; the active model/API pipeline is implemented in the modules listed above. |
| `backend/requirements.txt` | FastAPI, PyTorch, NumPy, OpenCV, Pillow, h5py and test/runtime dependencies. |
| `backend/tests/` | Pytest fixtures and API, inference, model, loader and preprocessing tests. |
| `frontend/src/App.tsx`, `main.tsx`, `styles.css` | React application composition, browser entry point and application styling. |
| `frontend/src/components/` | Layout/navigation, result viewer, status/errors/loading, upload controls. |
| `frontend/src/hooks/` | API health, four-modality analysis, HDF5 dataset analysis and single-image preview state. |
| `frontend/src/pages/` | Dashboard, dual-input/HDF5 workflow, single image, analysis and model information pages. |
| `frontend/src/services/api.ts` | API base URL selection, health parsing, multipart requests, response validation and errors. |
| `frontend/src/types/` | Typed API, analysis, dataset, image contracts. |
| `frontend/src/services/api.test.ts` | Vitest checks for upload validation and multipart contracts. |
| `frontend/package.json`, Vite/Tailwind/PostCSS/ESLint/TypeScript configs | Frontend dependencies, test/build/lint scripts and development/build configuration. |
| `frontend/vercel.json` | Vite build/output settings and SPA rewrite for Vercel. |
| `models/best_unet_brats2020.pth` | Actual trained checkpoint, 93,338,355 bytes. |
| `training artifacts/` | Original notebook, EDA summary, patient-level split CSV, training-curve PNG, prediction visualization PNG, test metrics JSON. |
| `validation samples/` | Five genuine non-empty BraTS HDF5 validation samples, prior empty sample, sample manifest. HDF5 files are ignored by Git. |
| `validation evidence/phase_9_3_4/` | API result CSV/JSON, runtime metadata, MRI/ground-truth/prediction/overlay PNGs and browser screenshots from real validation. |
| `docs/` | API, architecture, deployment, development roadmap, installation, limitations, model, integration, project, testing and user-guide documents. |
| `scripts/` | Directory exists with `.gitkeep`; no active script files were present in the inspected inventory. |
| Root configuration | `.gitignore`, `.dockerignore`, `.env.example`, Dockerfile, Compose, Render Blueprint and README. |
| Local-only/generated | `.venv/`, `.pytest_cache/`, Python `__pycache__`, frontend build output; do not publish. |

## 3. Functional Completeness

| Workflow | Status | Evidence / qualification |
|---|---|---|
| Application startup | Implemented and verified | Local FastAPI health returned ready; Vite frontend returned HTTP 200. Docker/Render startup was not tested. |
| Backend health check | Implemented and verified | `/health`, `/health/live`, `/health/ready`; current health reports checkpoint available and strict load successful. |
| Frontend startup | Implemented and verified | Vite page served successfully; production build also passes. |
| Backend/frontend communication | Implemented and verified | Phase 9.3.4 browser upload reached `/api/predict/hdf5` and rendered the response. |
| HDF5 file upload | Implemented and verified | Five genuine files returned HTTP 200 through the direct HDF5 endpoint. |
| HDF5 structure validation | Implemented and verified | Validates extension, upload size, HDF5 readability, `image`, optional `mask`, shapes and finite numeric arrays; relevant negative cases are tested. |
| Four-channel MRI preprocessing | Implemented and verified | HDF5 channels-first/channels-last input is converted to float32 channels-first without resizing or default normalization. Real sample inference succeeded. |
| Strict checkpoint loading | Implemented and verified | `load_state_dict(..., strict=True)`; live health reports strict load true. |
| Model inference | Implemented and verified | Five real sample HTTP requests succeeded in Phase 9.3.4 with the trained checkpoint. |
| Binary mask generation | Implemented and verified | Sigmoid output thresholded and returned as a 240 × 240 mask; validation evidence confirmed binary masks. |
| Ground-truth extraction | Implemented and verified | Optional 3-channel mask converted with `np.any(mask > 0, axis=-1)`; endpoint output matched the five local sample targets. |
| Prediction visualization | Implemented and verified | MRI, mask and probability image representations returned and displayed. |
| Overlay visualization | Implemented and verified | Prediction overlay returned and shown; validation evidence also contains ground-truth overlays. |
| Dice and IoU | Implemented and verified | Endpoint calculates optional sample Dice/IoU and frontend displays them for HDF5 uploads with a mask. |
| Precision and recall | Partially implemented | Present in the Phase 9.3.4 validation CSV/calculation and training metrics artifact, but not calculated/returned by the HDF5 API or displayed as per-upload sample metrics. |
| Invalid-file rejection | Implemented and verified | Backend tests cover unsupported extensions/corruption; Phase 9.3.4 browser evidence shows a non-HDF5 file rejected and inference disabled. |
| Error handling | Partially implemented | Common malformed data, unavailable model and upload failures have explicit API handling/tests. Operational/cloud failures and every exception path were not exhaustively tested. |
| Single-image preview workflow | Implemented; partially verified | API preprocessing/conversion and backend behavior are covered by tests. It remains preview-only and does not fabricate a four-channel prediction. A separate browser end-to-end single-image run was not part of this audit. |

## 4. Model and Data Integrity

- Checkpoint path: `models/best_unet_brats2020.pth`.
- Current size: `93,338,355` bytes.
- SHA-256: `45F367CF045437E18AA3F4B685F97192F133DBE597E55FC495BE437E16876D72`, matching the previously verified Phase 9.3.4 checkpoint hash.
- Model: 2D U-Net, four input channels, one output channel, 240 × 240 input, 7,766,273 parameters. Strict loading is preserved.
- Device: current local service uses CPU; CPU support has been exercised. CUDA was unavailable during previous real-sample validation.
- Modality order: FLAIR, T1, T1ce, T2.
- HDF5 inference preprocessing: float32 conversion, channels-first layout, no resize, default normalization `none`.
- Runtime threshold value is 0.5. The training notebook uses `sigmoid(logits) > 0.5`; runtime uses `probabilities >= threshold`. They differ only for values exactly equal to 0.5, but this boundary discrepancy should be resolved/explicitly accepted before claiming exact threshold parity. No change was made during this audit.
- Dashboard test-set values are hardcoded display constants, but match `training artifacts/test_metrics.json` after rounding and carry a disclaimer that they are project test-set figures, not per-upload results or independently reproduced metrics.
- Unit tests create local fixtures/reference state dictionaries; they are not reported as trained-checkpoint inference. The Phase 9.3.4 real results are separately persisted.
- The checkpoint SHA-256 and Phase 9.3.4 artifact presence were checked. No baseline artifact was changed.

## 5. Security Findings

- No non-example `.env` file was found in the project. Runtime/deployment source scanning found no common API-key, private-key, AWS-key or token patterns. This pattern scan is not a full secret-scanning certification.
- Runtime code contains no hardcoded Windows user paths. `localhost:8000` is used as the development frontend API default; production requires `VITE_API_URL`.
- The root and backend example environment files disagree: root `.env.example` describes inference disabled, `backend/models/...`, and minmax normalization; `backend/.env.example` describes enabled inference, root `models/...`, and `none`. The latter matches current local verified settings; the root copy is stale.
- `backend/.env.production.example` is ignored by `.gitignore` because `.env.*` is excluded and only `.env.example` is re-included. This can leave deployment guidance out of a future repository unless explicitly resolved.
- `validation evidence/phase_9_3_4/validation_results.csv`, `validation_summary.json`, and `inference_environment.json` include absolute local paths containing the Windows username. Sanitize those paths before publishing.
- `.gitignore` excludes `*.h5` and `*.pth`, but does not exclude validation-evidence PNGs, training-artifact PNGs, or all generated result files. Real MRI visualizations may be sensitive/licensing-restricted. Review consent, licensing, anonymization and distribution rights before publication.
- `.dockerignore` excludes HDF5 and checkpoint extensions, but does not exclude `training artifacts/` or `validation evidence/`, so those files can be sent in the Docker build context unnecessarily.
- HDF5 prediction reads bounded upload content into memory and uses `BytesIO`; HDF5 preparation uses a temporary directory context which cleans up. Uploads are not persistently stored by these endpoints. Configured per-file limit is 10 MiB.
- No broad patient dataset is present; the workspace contains the five selected sample files and prior empty sample. Do not publish these MRI samples or derived image outputs without confirming permitted use.

## 6. GitHub Publication Readiness

**Not ready to publish from the current workspace.** `C:\Users\sujay\OneDrive\Desktop\Brain Tumor` has no `.git` directory; `git rev-parse --show-toplevel` resolves to `C:\Users\sujay`, and Git reports zero tracked project files. A prior status query therefore enumerated user-profile content as untracked. No Git add/commit/push/remote operations were performed. Establish or open the correct project repository before any Git operation.

The checkpoint is 93,338,355 bytes (about 89 MiB): below GitHub's 100 MiB hard individual-file limit but above its 50 MiB warning threshold. It is intentionally excluded by `.gitignore`; a normal commit will not include it. Recommended distribution choices:

1. Prefer Git LFS if the project repository and LFS quota/bandwidth policy support this checkpoint.
2. Otherwise store it in private, access-controlled object storage or a private release/artifact store, and download it using a controlled deployment mechanism.
3. Record an immutable checksum and verify it after retrieval.
4. Do not force-add patient MRI files or result images; review legal/data permissions and sanitize local paths first.

The current directory is not safely publishable until the repository-root issue and ignored/unignored artifact policy are addressed.

## 7. Render Deployment Readiness

**Inference deployment is not ready.** The local architecture supports a separately hosted Vercel frontend and Render Docker backend, but current Render/container settings prevent the validated model workflow:

- `Dockerfile` copies `models/` to `/app/models`.
- `.dockerignore` excludes `*.pth`, including the only trained checkpoint. Docker is not installed here, so build success was not tested; the current build context cannot include the checkpoint as configured.
- `render.yaml` sets `MODEL_INFERENCE_ENABLED=false`, architecture/preprocessing verification false, and normalization `minmax`. Those values leave inference unavailable and differ from the locally verified contract (`true`, verified flags, `none`, threshold `0.5`).
- `render.yaml` points to `/app/backend/models/best_unet_brats2020.pth`, but the Dockerfile's target is `/app/models/best_unet_brats2020.pth`.
- Render has one backend service. The frontend is intended for Vercel; its production build needs `VITE_API_URL` set to the Render URL. Render `CORS_ORIGINS` is `sync: false`, so the exact deployed frontend origin must be supplied.
- Render's configured health check is `/health/live`, which only verifies process liveness. `/health/ready` returns 503 when the model is unavailable; the current deployment check would not detect that inference is gated.
- The Docker command honors Render's `PORT`, binds to `0.0.0.0`, and runs as a non-root user. Docker startup itself was not tested because Docker is unavailable.
- CPU inference is supported and was validated locally, but Render memory/cold-start capacity was not measured. The checkpoint is 93 MB on disk and the serialized object includes optimizer state/history in addition to weights; budget and measure target instance memory before deployment.
- Request limits, HDF5 cleanup and production docs disablement exist. CORS, model path, checkpoint delivery and readiness still need correction/configuration before deployment.

No deployment was attempted.

## 8. Regression Test Results

Commands executed on 2026-12-03:

| Command | Result |
|---|---|
| `C:/Users/sujay/AppData/Local/Programs/Python/Python311/python.exe -m pytest backend/tests -q` | **35 passed** in 6.35 s. |
| `npm test` from `frontend/` | **8 passed**. |
| `npm run build` from `frontend/` | **Passed**, TypeScript check and Vite production build succeeded. |
| `npm run lint` from `frontend/` | **Passed**, ESLint returned no errors. |
| Local `GET http://127.0.0.1:8000/health` | **200**, model ready, CPU, strict load true. |
| Local `GET http://127.0.0.1:5173/` | **200**, frontend HTML served. |

The repository `.venv` is Python 3.14.3 but has no `pytest`, `torch`, `fastapi` or `h5py`. Python 3.11.9 is the available configured backend test runtime and contains the dependencies. Node 24.14.1/npm 11.11.0 were used. Docker is unavailable, so no `docker build` check was possible.

## 9. Critical Issues

1. **Checkpoint absent from Docker context and Render path mismatch.** `.dockerignore` excludes `*.pth`; `Dockerfile` copies the model to `/app/models`; `render.yaml` points elsewhere and disables inference.
2. **Unsafe Git root.** No project `.git` directory; Git resolves to the user profile. GitHub publication must stop until the correct repository is opened/created.
3. **Sensitive evidence paths and unignored images.** Validation JSON/CSV records local absolute paths; generated MRI PNGs are not excluded from Git/Docker context.
4. **Application metric gap.** Runtime HDF5 response/UI calculate/show Dice and IoU only; precision and recall are absent per sample.
5. **Threshold comparator discrepancy.** Notebook uses `> 0.5`; runtime uses `>= 0.5`.
6. **Documentation/config drift.** README, backend model README, deployment guide, testing guide, root env example and FastAPI description contain stale claims/settings inconsistent with the current verified model and real HDF5 baseline.

## 10. Recommended Fixes in Priority Order

1. Establish the correct isolated Git repository root. Do not run Git publication commands from the current parent-root context.
2. Decide checkpoint distribution (LFS or protected artifact storage), then make Docker build context and checkpoint path consistent. Verify checksum after image/startup retrieval.
3. Align Render variables with the verified inference contract only after secure checkpoint delivery is in place; set the actual frontend CORS origin and Vercel `VITE_API_URL`. Choose an appropriate readiness check and test on the intended Render instance.
4. Exclude or sanitize real MRI-derived PNGs/validation outputs and absolute user paths before publication; exclude training/validation artifacts from the Docker build context unless specifically required.
5. Add per-sample precision and recall to the API/UI if those metrics are part of the product requirement, with documented empty-denominator conventions.
6. Decide whether exact equality at probability 0.5 should follow notebook `>` or runtime `>=`; test and document the chosen boundary behavior.
7. Refresh conflicting README, model/deployment/testing docs and environment examples from the verified state. Keep original test-set metrics explicitly distinct from per-upload metrics.
8. Re-run the regression suite and perform a Docker build, checkpoint-load health check, real HDF5 smoke test and memory measurement before deployment.

## 11. Final Readiness Assessment

**NOT READY** for GitHub publication or Render inference deployment. The local application and real-sample inference baseline work and regression tests pass, but the current Git root is unsafe, model packaging/path/configuration is inconsistent, and generated MRI evidence requires a publication/privacy review. No Phase 11 work should begin until these audit findings are reviewed.
