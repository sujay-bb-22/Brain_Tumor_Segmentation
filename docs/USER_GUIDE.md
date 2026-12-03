# User Guide

## Start the application

Start the backend and frontend as separate processes:

```powershell
# Terminal 1
python -m uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000

# Terminal 2
cd frontend
npm run dev
```

Open `http://127.0.0.1:5173/`.

## Dashboard

The dashboard provides:

- A project overview.
- Backend/model readiness information.
- Supplied test-dataset evaluation metrics.
- Navigation to MRI analysis and model information.

The displayed project metrics are supplied project figures and are not independently reproduced by the repository tests.

## Upload MRI modalities

Open **MRI analysis** and select a mode:

- **Multi-Modal MRI Dataset** accepts one HDF5 file containing four modalities.
- **Single MRI Image** accepts JPG, JPEG, or PNG for preprocessing and preview only.

A single ordinary MRI image is not sufficient for four-channel segmentation.

The HDF5 file must contain a numeric finite `image` key shaped `(240, 240, 4)` or `(4, 240, 240)`. Channel order is verified as FLAIR, T1, T1ce, T2. Input is converted to float32/channels-first without resizing or normalization.

An optional `mask` key is used only as ground truth for sample-level comparison; it is never used to generate the prediction. The app displays Dice, IoU, precision and recall for that uploaded sample only when the mask is valid.

Supported file types:

- HDF5: `.h5`
- Single images: `.jpg`, `.jpeg`, `.png`

ZIP and NIfTI uploads are not supported.

Each file must be within the configured 10 MB default limit. The browser and backend also validate image readability and dimensions.

## Input requirements

Use corresponding, spatially registered images from the same patient and the same MRI slice. The backend requires identical source dimensions and resizes all modalities to 240 x 240.

The alignment checkbox records only an uploader attestation. The application cannot prove patient identity, slice identity, or spatial registration from raster data.

## Validation behavior

The interface reports:

- Empty files.
- Unsupported extensions.
- File-size violations.
- Browser decoding failures.
- Dimension-limit violations.
- Mismatched source dimensions.
- Missing modalities.

In four-raster mode, the Analyze button remains disabled until all four files validate, dimensions match, and the alignment confirmation is selected. HDF5 mode has a separate Run inference action.

## Start analysis

When ready, select **Analyze MRI slice**. The interface shows upload progress and waits for the backend response.

For HDF5, choose **Run inference** to call `POST /api/predict/hdf5`. The backend returns an explicit validation/model error if the file or model is unavailable; the frontend does not generate a local fallback prediction. The four-raster workflow remains available separately.

## Interpretation of results

A successful response displays:

- Original resized FLAIR preview.
- Binary mask.
- FLAIR/mask overlay.
- Probability heatmap.
- Tumor pixel count.
- Positive-pixel percentage.
- Backend inference duration.
- When a ground-truth mask is present: single-sample Dice, IoU, precision and recall.

The percentage is based on the 240 x 240 output slice. It is not a physical tumor area or clinical tumor volume. The dashboard's test-set metrics are original project artifacts and are not the metrics for the uploaded sample.

## Reset

Use **Reset inputs** or **Clear analysis** to cancel an active request, release image preview URLs, clear files, and return to the upload state.

## Common errors

| Message or state | Action |
|---|---|
| API offline | Start the backend and verify `VITE_API_URL` |
| Model unavailable | Check `/health` and provide a verified checkpoint/configuration |
| Missing modality | Upload all four required fields |
| Dimension mismatch | Replace the inputs with corresponding aligned images of equal source dimensions |
| Unsupported file | Use PNG, JPEG, BMP, or TIFF |
| Alignment not confirmed | Confirm the uploader attestation |
| 413 response | Reduce image size below the configured limit |
| 500 response | Review backend logs; no local fallback result is generated |

## Safety notice

This tool is an academic research prototype. It must not be used for diagnosis or medical decision-making.
