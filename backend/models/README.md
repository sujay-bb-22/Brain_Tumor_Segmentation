# Model Artifacts

The deployment checkpoint is `models/best_unet_brats2020.pth` at the workspace root. The Dockerfile copies this exact file to `/app/models/best_unet_brats2020.pth`; the image build fails if it is missing or empty. The checkpoint contains a `model_state_dict` wrapper and loads strictly into the notebook-matched 2D U-Net.

Do not modify, replace or retrain the weights. The `.gitignore` and `.dockerignore` explicitly allow this one required checkpoint while excluding other model files and raw medical datasets. See [docs/MODEL_INTEGRATION.md](../../docs/MODEL_INTEGRATION.md) and [docs/DEPLOYMENT.md](../../docs/DEPLOYMENT.md).
