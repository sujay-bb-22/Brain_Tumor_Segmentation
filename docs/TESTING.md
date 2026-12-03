# Testing

## Existing automated tests

### Backend

The pytest suite covers:

- Root, health, liveness, and readiness endpoints.
- Missing modalities.
- Invalid and unsupported images.
- Per-image size enforcement.
- Alignment attestation.
- Disabled-model prediction behavior.
- OpenAPI/response schema documentation.
- Reference U-Net output dimensions and invalid channel/dimension handling.
- Strict checkpoint loading success and failure.
- Missing checkpoints.
- HDF5 valid data, missing image, wrong shape, wrong channel count, NaN/infinity, corrupted files, unsupported extensions, ground-truth masks, Dice/IoU and precision/recall.
- Preprocessing shape, dtype, grayscale conversion, channel order, and mismatched dimensions.
- Real reference-model inference producing valid 240 x 240 PNG visualizations.

The test suite uses locally generated images and locally created state dictionaries. It does not claim that a reference state dict is the trained BraTS checkpoint.

### Frontend

Vitest coverage verifies multipart field names and refusal to build a prediction request when a modality is missing.

## Execute tests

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

## Verified results

The latest Phase 10.1 remediation run verified:

- Backend: 37 pytest tests passed.
- Frontend: 8 Vitest tests passed.
- Frontend production build passed.
- Frontend ESLint passed.

Test counts should be re-run after future code changes.

## Backend startup check

```powershell
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```

A live health check is available at:

```powershell
Invoke-RestMethod -Uri http://127.0.0.1:8000/health
```

Backend tests include direct HDF5 validation and prediction integration. Mock or randomly initialized reference checkpoints are used only to test API mechanics and strict-loader behavior; they are not reported as real checkpoint inference.

Real BraTS HDF5 validation was completed for five genuine samples. Per-sample responses and visualizations are stored in `validation evidence/phase_9_3_4/`; these are distinct from the original full test-set metrics.

## Coverage gaps

- The complete BraTS dataset is not included; only selected real validation samples are present locally and excluded from source-control publication.
- Training/validation/test pipeline reproduction is not available.
- Browser automation has not replaced unit tests as a complete end-to-end test suite.
- Accessibility testing is manual/structural rather than automated with a dedicated axe suite.
- Cloud deployment is not tested; Docker is unavailable in the audit environment and no Render deployment was performed.
- Docker execution could not be tested on this Windows environment when Docker was unavailable.

## Test data policy

Use synthetic or appropriately licensed scans only. Do not commit patient-identifiable MRI data. Tests must not rely on random fake prediction results or hardcoded model output presented as real inference.
