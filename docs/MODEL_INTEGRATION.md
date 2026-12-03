# Model Integration Gate

The application uses the actual trained checkpoint with the notebook-matched architecture and HDF5 preprocessing. Local strict loading and real BraTS sample inference have been verified. This document records the runtime contract; production deployment still requires a built-image and host-resource check.

## Verified Contract

- Architecture: 2D U-Net with four input channels, one output, DoubleConv/BatchNorm/ReLU blocks, feature widths 32/64/128/256/512 and skip connections.
- Checkpoint: `models/best_unet_brats2020.pth`, containing `model_state_dict`; strict state-dictionary loading succeeds.
- Parameter count: 7,766,273.
- Input: HDF5 `image` shaped `(240, 240, 4)` (or supported channels-first form), channel order FLAIR, T1, T1ce, T2.
- Preprocessing: float32 cast, channels-first layout, no HDF5 resize or normalization.
- Output: logits `(1, 1, 240, 240)`, sigmoid, 0.5 binary threshold.
- Ground truth: optional `mask`; three-channel target uses `np.any(mask > 0, axis=-1)`.
- Validation: five genuine samples and frontend workflow recorded in `validation evidence/phase_9_3_4/`.

## Safety Rules

- Missing checkpoint or a strict load mismatch makes inference unavailable with a clear error.
- Do not substitute another architecture/checkpoint, create synthetic masks, or infer from one arbitrary modality.
- Do not publish patient data or place checkpoint artifacts in the frontend.
- Keep original test-artifact metrics separate from per-sample upload metrics; neither is clinical accuracy.
- Present the tool as an academic prototype, never as a clinical diagnostic system.

## Artifact Location and Deployment

The checkpoint is stored at the workspace-root `models/best_unet_brats2020.pth`. Docker copies it to `/app/models/best_unet_brats2020.pth`; the image build checks that the file exists and is non-empty. Render and backend environment configuration use that same path. The exact checkpoint is Git-trackable; raw HDF5 and generated MRI evidence remain ignored. Verify the checkpoint SHA-256 after any artifact transfer.
