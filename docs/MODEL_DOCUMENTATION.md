# Model Documentation

## Dataset

The project is based on **BraTS 2020** and is documented as a four-modality brain MRI segmentation project.

The original training notebook is in `training artifacts/Untitled0.ipynb`; selected genuine HDF5 samples and a validation manifest are in `validation samples/`. The full training dataset is not included. The notebook and `training artifacts/` are the source for the documented model and preprocessing contract.

## Modalities

| Modality | API field | Channel position |
|---|---|---:|
| FLAIR | `flair` | 1 |
| T1 | `t1` | 2 |
| T1ce | `t1ce` | 3 |
| T2 | `t2` | 4 |

The interface and backend preserve this order. Users must provide spatially aligned images from the same patient and slice.

## Dataset representation

The application accepts one HDF5 `.h5` file for direct inference through `/api/predict/hdf5`; `/api/dataset/prepare` validates only, while `/api/predict` accepts four aligned 2D raster images. HDF5 support accepts `(240, 240, 4)` or `(4, 240, 240)` and creates a `(1, 4, 240, 240)` float32 tensor.

Masks are represented as one binary channel. A positive pixel is 1 and a background pixel is 0 after thresholding model probabilities.

## Implemented preprocessing

The HDF5 implementation in `backend/app/preprocessing.py`:

1. Requires a numeric finite image shaped `(240, 240, 4)` or `(4, 240, 240)`.
2. Casts the data to float32 and transposes to channels-first where required.
3. Preserves FLAIR, T1, T1ce, T2 channel order.
4. Does not resize or normalize the HDF5 image, matching notebook handling.
5. Creates a PyTorch tensor shaped `(1, 4, 240, 240)`.

The separate raster workflow decodes grayscale images, checks equal source dimensions, resizes to 240 x 240, and uses the configured normalization; it is not the HDF5 training input path.

## Trained U-Net architecture

The implementation in `backend/app/model.py` matches the notebook architecture:

- Four input channels.
- One output channel.
- Feature widths 32, 64, 128, 256, and 512 at the bottleneck.
- Four encoder stages.
- Two-convolution blocks with BatchNorm and ReLU.
- Max-pooling downsampling.
- A bottleneck stage.
- Transposed-convolution upsampling.
- Skip connections by concatenating decoder tensors with matching encoder tensors.
- One-by-one convolution producing logits or probability-like output.

The expected output shape for a `(1, 4, 240, 240)` input is `(1, 1, 240, 240)`.

The model has 7,766,273 parameters and produces logits shaped `(1, 1, 240, 240)` for the supported input.

## Checkpoint loading

The loader supports:

- Raw tensor-only state dictionaries.
- `state_dict` wrappers.
- `model_state_dict` wrappers.

It uses strict loading and does not silently substitute missing or unexpected weights.

The checkpoint is `models/best_unet_brats2020.pth`. It is a wrapper containing `model_state_dict`, `optimizer_state_dict`, epoch and history entries. The loader extracts the state dictionary and calls `load_state_dict(..., strict=True)`. The real checkpoint has loaded successfully with all keys matching.

Runtime readiness gates:

- `MODEL_INFERENCE_ENABLED=true`.
- Checkpoint file exists.
- Strict state-dict load succeeds.
- `MODEL_ARCHITECTURE_VERIFIED=true`.
- `MODEL_PREPROCESSING_VERIFIED=true`.
- `MODEL_THRESHOLD` is configured.


## Training configuration

The notebook and supporting artifact files are present. They record training configuration and evaluation outputs; this application audit did not retrain the model or rerun the complete test-set evaluation.

The original test artifact reports:

| Metric | Value |
|---|---:|
| Pixel Dice | 88.58% |
| Pixel IoU | 79.50% |
| Precision | 88.22% |
| Recall | 88.94% |
| Specificity | 99.87% |

These are original test-set figures, not metrics for an uploaded slice. Five separate genuine-sample results are recorded in `validation evidence/phase_9_3_4/validation_results.csv`.

The notebook contains training configuration, but the complete experiment and full test-set evaluation have not been rerun as part of application validation. Do not present artifact metrics as newly reproduced results.

## Reported evaluation values

Dashboard test-set values are displayed with a disclaimer and are sourced from the original metrics artifact. Per-upload HDF5 responses calculate sample Dice, IoU, precision and recall from the returned binary prediction and uploaded ground truth. These are pixel metrics, not patient-level or clinical accuracy.

## Threshold and output interpretation

The backend applies sigmoid to model output when `MODEL_OUTPUT_IS_LOGITS=true` (the trained model returns logits).

It then applies `MODEL_THRESHOLD=0.5` to generate a Boolean mask. Runtime currently uses `>=`; the notebook uses `>`, differing only for probabilities exactly equal to 0.5. Pixel percentage is:

```text
positive pixels / (240 * 240) * 100
```

The threshold value is configured as 0.5 and was exercised in real-sample inference. The notebook/runtime comparison difference at exactly 0.5 is documented above.

## Limitations

- Full training dataset and complete experiment rerun are not included.
- Render/Docker deployment and target-host resource use are not yet verified.
- No clinical validation.
- No volumetric 3D segmentation.
- No patient/slice registration verification from images alone.
