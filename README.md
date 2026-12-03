# Brain Tumor Segmentation Using U-Net and Deep Learning

An academic prototype for four-modality BraTS 2020 brain MRI slice segmentation using React, FastAPI, and PyTorch. The trained checkpoint is integrated and has been strictly loaded for local CPU inference. Cloud deployment has not been validated.

## 1. Project Overview

Brain tumor segmentation identifies tumor-related pixels in MRI studies. It can support research and radiology workflows, but requires careful validation and must not be presented as a clinical diagnosis.

This project uses a 2D U-Net for binary segmentation from FLAIR, T1, T1ce, and T2 MRI modalities. The browser workflow supports direct BraTS-style HDF5 inference with optional ground-truth comparison, four aligned raster modality inputs, and a separate single-image preview-only path.

The workspace includes the actual trained `best_unet_brats2020.pth` checkpoint at `models/best_unet_brats2020.pth`. It loads strictly into the notebook-matched U-Net. Local CPU inference has been verified; CUDA is selected automatically when available. Render deployment remains unverified.

## 2. Objectives

- Automate binary segmentation for four-channel 2D MRI slice input.
- Process FLAIR, T1, T1ce, and T2 as a fixed modality set.
- Implement a U-Net encoder-decoder segmentation architecture.
- Provide strict checkpoint loading and explicit model readiness states.
- Visualize original FLAIR, binary mask, overlay, probability map, and slice metrics.
- Provide a responsive React interface with validation and error states.
- Integrate frontend and backend through a typed HTTP multipart API.

## 3. Dataset

The project is based on **BraTS 2020**. The original training notebook and selected validation samples are in `training artifacts/` and `validation samples/`; the complete training dataset is not included.

- Input: four spatially aligned MRI modalities.
- Channel order: FLAIR, T1, T1ce, T2.
- Current application unit: one 2D raster slice per modality.
- Model input size: 240 x 240 pixels.
- Tensor shape: `(1, 4, 240, 240)`.
- Mask output: `(1, 1, 240, 240)`.
- Supported raster formats: PNG, JPEG, BMP, and TIFF.

The original notebook specifies HDF5 image channels as FLAIR, T1, T1ce, T2, with float32 conversion and no normalization. It builds the binary target from the three mask channels using `np.any(mask > 0, axis=-1)`. It does not establish image registration from uploaded files; the raster workflow relies on uploader attestation.

## 4. Model Architecture

The implemented U-Net in `backend/app/model.py` matches the original training notebook:

- Four convolutional input channels.
- Two-convolution encoder blocks with BatchNorm and ReLU.
- Four pooling stages for downsampling.
- Feature widths 32, 64, 128, 256, and 512 through the bottleneck.
- Transposed-convolution upsampling.
- Skip connections through tensor concatenation.
- A 1 x 1 convolution producing one output channel.

The model has 7,766,273 parameters and produces one output channel. The checkpoint loader uses strict state-dictionary loading.

## 5. Model Training

The original notebook is available at `training artifacts/Untitled0.ipynb`. Supporting artifacts include training curves, prediction visualizations, split information and `test_metrics.json`. The full training data and a complete training rerun are not part of this workspace. The model was not retrained for the application.

The notebook records the architecture, HDF5 data path and training configuration. Validation metrics below are reported from the supplied artifact; this project audit did not independently reproduce the full test-set evaluation.

Details not independently established by this application include:

- Dataset preparation or patient-level splitting.
- Loss function.
- Optimizer or learning rate.
- Epoch count or batch size.
- Early stopping.
- Augmentation.

The selected real-sample validation results are separate from these original test-set metrics and are recorded in `validation evidence/phase_9_3_4/validation_results.csv`.

## 6. Evaluation Metrics

The following values are supplied project information and must not be described as independently reproduced:

| Metric | Original test artifact |
|---|---:|
| Pixel Dice | 88.58% |
| IoU | 79.50% |
| Precision | 88.22% |
| Recall | 88.94% |
| Specificity | 99.87% |

Dice and IoU measure pixel overlap. Precision, recall, and specificity measure pixel-level classification outcomes. They are not patient-level diagnostic metrics.

The backend also reports positive-pixel percentage for the 240 x 240 output slice. That percentage is not a physical tumor area or volume.

## 7. System Architecture

```mermaid
flowchart LR
  U[Browser] --> F[React frontend]
  F -->|HDF5 or four aligned modalities| A[FastAPI]
  A --> V[Validation and size limits]
  V --> P[240 x 240 preprocessing]
  P --> L{Model ready}
  L -->|No| E[503 unavailable]
  L -->|Yes| M[PyTorch U-Net]
  M --> X[Threshold and visualizations]
  X --> F
  E --> F
```

See [Architecture](docs/ARCHITECTURE.md) for component and data-flow details.

## Direct HDF5 Workflow

The API provides `POST /api/predict/hdf5` for one `.h5` upload. The file must contain an `image` dataset shaped `(240, 240, 4)` or `(4, 240, 240)` in FLAIR, T1, T1ce, T2 order. HDF5 input is converted to channels-first float32 without resizing or normalization. An optional `mask` dataset may be `(240, 240)`, `(240, 240, 1)`, or `(240, 240, 3)` and is converted using the notebook's binary-target rule. When ground truth is present, the response includes sample Dice, IoU, precision and recall. These metrics describe only the uploaded slice.

## 8. Technology Stack

| Area | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite |
| Styling | Tailwind CSS, custom CSS |
| Icons | Lucide React |
| HTTP client | Axios |
| Backend | FastAPI, Uvicorn |
| Configuration | Pydantic Settings |
| ML runtime | PyTorch |
| Image processing | Pillow, OpenCV, NumPy |
| Backend tests | pytest, FastAPI TestClient |
| Frontend tests | Vitest |
| Frontend build/lint | TypeScript, Vite, ESLint |
| Deployment | Docker, Docker Compose, Vercel and Render configuration |

## 9. Project Structure

```text
.
├── backend/
│   ├── app/
│   │   ├── api/routes.py
│   │   ├── core/config.py
│   │   ├── inference.py
│   │   ├── main.py
│   │   ├── model.py
│   │   ├── model_loader.py
│   │   └── preprocessing.py
│   ├── models/README.md
│   ├── tests/
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── types/
│   │   └── styles.css
│   ├── package.json
│   └── vite.config.ts
├── docs/
├── scripts/
├── Dockerfile
├── docker-compose.yml
├── render.yaml
└── .gitignore
```

## 10. Installation

Python 3.10 or newer and Node.js 20 or newer are suitable for the repository configurations.

### Backend

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend/requirements.txt
Copy-Item backend/.env.example backend/.env
python -m uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000
```

### Frontend

```powershell
cd frontend
npm ci
Copy-Item .env.example .env
npm run dev
```

The frontend opens at `http://127.0.0.1:5173/`. Swagger is available at `http://127.0.0.1:8000/docs` in development.

Complete setup instructions are in [Installation and Setup](docs/INSTALLATION_AND_SETUP.md).

## 11. Running the Application

```powershell
# Terminal 1
# Run this from the repository root.
python -m uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000

# Terminal 2
Set-Location frontend
npm run dev
```

Health checks:

- `http://127.0.0.1:8000/health`
- `http://127.0.0.1:8000/health/live`
- `http://127.0.0.1:8000/health/ready`

## 12. API Documentation

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/` | API information |
| GET | `/health` | API and model status |
| GET | `/health/live` | Process liveness |
| GET | `/health/ready` | Model readiness |
| POST | `/api/predict/hdf5` | Direct BraTS HDF5 inference and optional sample-level ground-truth comparison |
| POST | `/api/dataset/prepare` | HDF5 validation/preparation only; does not infer |
| POST | `/api/predict` | Four-modality segmentation request |
| POST | `/api/image/prepare` | Single-image preview/preprocessing only |

Multipart fields are `flair`, `t1`, `t1ce`, `t2`, and `same_patient_slice_aligned=true`.

See [API Documentation](docs/API_DOCUMENTATION.md).

## 13. Application Workflow

1. For direct inference, upload one `.h5` file to `/api/predict/hdf5`; `image` must contain the four modalities in FLAIR, T1, T1ce, T2 order.
2. The backend validates HDF5 structure, shape, finite values and upload size, then uses the existing checkpoint-backed U-Net.
3. If an optional `mask` is present, the backend constructs binary ground truth and returns Dice, IoU, precision and recall for that sample.
4. The frontend displays the MRI preview, ground truth (when present), predicted mask and overlays.
5. Four-raster inference remains available at `/api/predict`; single JPG/PNG processing remains preview-only.

## 14. Validation Evidence

Phase 9.3.4 real-sample inference results, PNG visualizations and frontend screenshots are stored locally under `validation evidence/phase_9_3_4/`. The five sample metrics are slice-level results, not full-dataset or clinical performance. Review dataset permissions and sanitize local paths before distributing evidence.

## 15. Limitations

- The complete BraTS training set is not included.
- The full test-set evaluation was not repeated by the application audit.
- The model is not clinically validated.
- The application does not verify true patient/slice identity or registration.
- HDF5 channel order is verified as FLAIR, T1, T1ce, T2; patient/slice correspondence and registration cannot be inferred from image pixels alone.
- JPG/JPEG/PNG single-image processing is implemented only for preview and one-channel HDF5 conversion.
- ZIP and NIfTI multi-modality uploads are deferred.
- It supports 2D slices, not 3D volumetric segmentation.
- Free or limited hosting may not support PyTorch memory and inference requirements.
- Original test-set metrics are separate from the five-sample validation and are not clinical measurements.

See [Limitations and Future Work](docs/LIMITATIONS_AND_FUTURE_WORK.md).

## 16. Current Remediation Priorities

- Verify Docker build and target-host memory with the bundled checkpoint.
- Maintain sample-level precision, recall, Dice and IoU documentation/tests.
- Keep MRI evidence, raw samples and local absolute paths out of public commits.
- Do not extend the current scope beyond 2D BraTS 2020 brain tumor segmentation without a separate approved project phase.
- Verify Docker build and target-host memory before deployment.
- Add broader automated end-to-end and accessibility testing.
- Review permissions and anonymization for public MRI-derived evidence.

## 17. Documentation Index

- [Project Overview](docs/PROJECT_OVERVIEW.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Model Documentation](docs/MODEL_DOCUMENTATION.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Installation and Setup](docs/INSTALLATION_AND_SETUP.md)
- [User Guide](docs/USER_GUIDE.md)
- [Testing](docs/TESTING.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Limitations and Future Work](docs/LIMITATIONS_AND_FUTURE_WORK.md)
- [Development Roadmap](docs/DEVELOPMENT_ROADMAP.md)
- [Model Integration Gate](docs/MODEL_INTEGRATION.md)

## 18. Disclaimer

This is an academic research prototype. It is not a clinically validated diagnostic tool and must not replace professional radiological evaluation or medical diagnosis.
