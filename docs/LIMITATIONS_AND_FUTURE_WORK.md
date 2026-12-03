# Limitations and Future Work

## Current limitations

### Model and validation scope

- Local strict loading of the trained checkpoint into the notebook-matched U-Net has been verified.
- Five genuine HDF5 samples were evaluated; this small slice sample is not a full dataset evaluation and does not establish clinical performance.
- The full BraTS training dataset is not included in this workspace.

### Preprocessing

- The implementation converts raster inputs to grayscale.
- It requires identical source dimensions.
- HDF5 inference converts to float32/channels-first without normalization or resize.
- The raster workflow separately converts to grayscale and resizes to 240 x 240.
- The training notebook uses `> 0.5`; current runtime uses `>= 0.5`, differing only at exact equality.

### Training evidence

- The original notebook and training artifacts are present, but the complete end-to-end training/evaluation run was not repeated for this audit.
- Original test-set metrics and five-sample validation metrics are separate; neither should be represented as clinical accuracy.
- Pixel/slice-level metric definitions and held-out evaluation provenance should be checked before presentation.

### Clinical safety

- The application is not clinically validated.
- It cannot prove patient identity or image registration.
- The alignment checkbox is only an uploader attestation.
- Output is not a diagnosis or a substitute for radiological review.

### Technical

- PyTorch and the checkpoint require adequate memory and disk capacity.
- CPU inference can be slow on small hosts.
- Free hosting services may sleep or exceed model memory limits.
- Docker build and cloud checkpoint delivery are not verified in this environment.
- The frontend uses raster 2D slices rather than full 3D volumes.

## Future work

- Keep checkpoint artifact provenance and deployment checksum verification reproducible.
- Benchmark memory, cold start and CPU inference on the intended host.
- Improve browser/API regression coverage and accessibility validation.
- Review data permissions and anonymization for any public sample/evidence distribution.
- Add uncertainty or explainability visualizations.
- Add case-level audit records without storing private medical data.
- Improve browser and backend validation for TIFF and large images.
- Add automated accessibility testing with axe or an equivalent tool.
- Add Playwright end-to-end tests using synthetic sample modalities.
- Pursue independent validation only under appropriate governance; this application is not clinically validated.

Future enhancements must not be described as implemented merely because they are proposed.
