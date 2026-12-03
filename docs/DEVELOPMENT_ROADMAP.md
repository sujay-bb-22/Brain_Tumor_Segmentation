# Development Roadmap

This roadmap records verified implementation status and outstanding release-readiness work. The project scope remains 2D BraTS 2020 brain tumor segmentation.

## Phase 0: Project Scaffold (complete)

- Establish backend, frontend, documentation, test, and script directories.
- Add dependency and environment templates, architecture notes, and this roadmap.
- Keep all outputs tied to actual backend inference; never create placeholder predictions.

**Exit criteria:** Backend/frontend directory boundaries and initial configuration/documentation are established.

## Phase 1: Verify the Trained Model Contract

**Status:** Complete for the existing checkpoint contract; five genuine HDF5 samples have been validated locally.

- Obtain the Colab notebook/source and checkpoint.
- Record the exact U-Net layer configuration, state-dict keys, checkpoint wrapper, and expected tensor shape.
- Confirm the four modality names and their channel order from the training data pipeline.
- Confirm file format, registration/alignment assumptions, slice/volume handling, intensity normalization, resizing, mask thresholding, and output interpretation.
- Load the actual checkpoint strictly and compare parameter count with the reported approximate 7.77 million.
- Reproduce at least one known validation/test example and document metric definitions and results.

**Exit criteria:** A reviewed model contract and reproducible checkpoint load; no guessed architecture or preprocessing.

## Phase 2: Backend and Inference

**Status:** API, validation, preprocessing, strict loading, real checkpoint inference, ground-truth comparison and visualization are implemented. Backend tests pass; production deployment remains pending.

- Implement configuration, API schemas, health/readiness endpoints, upload validation, and error handling.
- Implement the verified PyTorch model and checkpoint loader behind an inference service.
- Add preprocessing and postprocessing that match the training pipeline exactly.
- Reject incomplete modalities, incompatible dimensions/formats, missing checkpoints, and unverified model configuration with clear errors.
- Add pytest coverage for request validation, model loading, preprocessing, and inference using real or safely licensed test fixtures.

**Exit criteria:** Deterministic API behavior with the real checkpoint and no silent model fallback.

## Phase 3: Frontend Workflow

**Status:** Implemented for the available API contract.

- A four-modality input workflow with explicit labels, validation, and loading/error states exists.
- Call the REST API and render the returned binary mask with input context.
- Clearly communicate that outputs are experimental and not for clinical use.
- Add frontend lint, build, and component/service tests.

**Exit criteria:** A demonstrable end-to-end workflow that never treats one modality as four.

## Phase 4: Evaluation and Documentation

- Evaluate on a held-out, appropriately licensed test set using documented metric definitions.
- Report reproducible measurements separately from figures supplied in the project brief.
- Document limitations, data handling, known failure cases, and a demonstration protocol.

**Exit criteria:** Results and limitations can be explained and reproduced for project evaluation.

## Phase 5: Deployment Readiness

- Benchmark model artifact size, RAM, cold start, and CPU inference latency.
- Select a free-tier host only if its storage, memory, execution-time, and GPU constraints are acceptable; otherwise demonstrate locally and deploy the static frontend separately.
- Configure production environment variables, CORS, upload limits, health checks, and artifact handling without committing the checkpoint.
- Smoke-test the deployed application with a non-sensitive sample.

**Exit criteria:** Deployment constraints and operational limitations are documented, with a working demo or a defensible local-demo plan.

## Implemented status

The frontend workflow, backend API, verified U-Net, strict checkpoint loader, HDF5 ground-truth comparison, sample metrics, health endpoints and local real-sample validation are implemented. Deployment artifacts are configured but have not been built/deployed in this environment.

## Planned File Ownership

- Backend API and settings: `backend/app/main.py`, `backend/app/api/routes.py`, and `backend/app/core/config.py`.
- Model and inference pipeline: `backend/app/model.py`, `backend/app/model_loader.py`, `backend/app/preprocessing.py`, and `backend/app/inference.py`.
- Backend tests: `backend/tests/`.
- Frontend UI and API integration: `frontend/src/components/`, `pages/`, `services/`, `hooks/`, `types/`, and `utils/`.
- Checkpoint artifact: `models/best_unet_brats2020.pth`.
- Evaluation, model contract, and deployment notes: `docs/`.
- Reproducible development/demo helpers: `scripts/`.

## File Inventory

The backend files below already exist. Future files are planned and may be adjusted to match the verified Colab model contract.

- Implemented backend: `backend/app/main.py`, `backend/app/api/routes.py`, `backend/app/core/config.py`, `backend/app/model.py`, `backend/app/model_loader.py`, `backend/app/preprocessing.py`, and `backend/app/inference.py`.
- Implemented backend tests: `backend/tests/test_api.py`, `backend/tests/test_model.py`, `backend/tests/test_model_loader.py`, and `backend/tests/test_preprocessing.py`.
- Implemented frontend: `frontend/src/main.tsx`, `frontend/src/App.tsx`, `frontend/src/pages/`, `frontend/src/components/`, `frontend/src/services/`, `frontend/src/hooks/`, `frontend/src/types/`, and `frontend/src/styles.css`.
- Frontend tests: `frontend/src/services/api.test.ts`, plus the configured Vite build and ESLint checks.
- Model integration/evaluation: `docs/MODEL_INTEGRATION.md` (created), `scripts/evaluate_model.py`, and a documented reference-case test fixture that contains no patient-identifiable data.
- Deployment: `docs/DEPLOYMENT.md` and, only after hosting constraints are measured, a backend container definition and host-specific configuration. Do not select or promise a free-tier inference host before measuring resource use.
