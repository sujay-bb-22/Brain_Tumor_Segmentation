# Project Overview

## Problem

Brain MRI analysis requires identifying tumor tissue in a large number of two-dimensional slices or volumetric studies. Manual review can be time-consuming and depends on clinical expertise. This project investigates whether a U-Net-based deep learning model can produce a binary segmentation mask for an MRI slice.

## Motivation

The application combines a trained research model with a web interface to demonstrate a complete medical-imaging workflow: receiving aligned MRI modalities, validating the inputs, calling a backend, and visualizing the returned mask.

The project is academic and does not provide clinical diagnosis. It is intended to support learning and project demonstration, not radiological decision-making.

## Objectives

- Accept one HDF5 `.h5` file containing the FLAIR, T1, T1ce, and T2 modalities.
- Validate file format, size, source dimensions, and modality completeness.
- Require an uploader attestation that the files represent an aligned patient slice.
- Prepare the four modalities into a `(1, 4, 240, 240)` tensor when the backend contract is enabled.
- Use a U-Net implementation and a strict PyTorch checkpoint loader.
- Apply a configured threshold to model output and generate a binary mask.
- Return and visualize the original FLAIR, binary mask, overlay, probability map, and metrics.
- Report API/model readiness without generating fake predictions.

## Scope

### Implemented

- React and TypeScript frontend with dashboard, analysis, and model-information views.
- File selection, previews, validation, alignment confirmation, reset, loading, and error states.
- FastAPI root, health, readiness, liveness, and prediction routes.
- Four-part multipart upload contract.
- Raster validation and matching-dimension checks.
- 240 x 240 four-channel preprocessing implementation.
- Strict state-dict loading and explicit model readiness gates.
- Reference U-Net with 4 input channels and 1 output channel.
- PNG visualization encoding and frontend result display.
- Backend and frontend automated tests.
- Docker and hosting configuration examples.

### Verified locally; deployment still pending

- The trained checkpoint is `models/best_unet_brats2020.pth` and strict local loading has succeeded.
- The original training notebook is available at `training artifacts/Untitled0.ipynb`.
- Five genuine BraTS 2020 HDF5 validation samples were processed with the real checkpoint.
- Local CPU inference, the HDF5 frontend workflow, and sample Dice/IoU/precision/recall are verified.
- Render deployment and production resource sizing are not verified; consult `docs/DEPLOYMENT.md`.

## Expected outcomes

The intended end-to-end outcome is a browser-based tool that accepts four corresponding MRI slices and displays a model-generated tumor mask. The current repository demonstrates the complete application structure and validation flow, while live inference is blocked by the missing model compatibility evidence.
