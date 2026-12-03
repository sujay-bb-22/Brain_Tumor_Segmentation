"""FastAPI application for four-modality brain-tumor segmentation."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .api.routes import create_prediction_router
from .core.config import Settings, get_settings
from .model_loader import ModelManager

logger = logging.getLogger(__name__)


def create_app(settings: Settings | None = None) -> FastAPI:
    app_settings = settings or get_settings()
    model_manager = ModelManager(app_settings)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        model_manager.load()
        if model_manager.status != "ready":
            logger.warning("Model is not ready: %s", model_manager.error)
        app.state.model_manager = model_manager
        yield

    is_production = app_settings.app_env.lower() == "production"
    application = FastAPI(
        title="Brain Tumor Segmentation API",
        version="0.1.0",
        description=(
            "Academic prototype for binary segmentation from four spatially aligned "
            "BraTS-style MRI modalities (FLAIR, T1, T1ce, T2). Inputs must be from "
            "the same patient and slice. Direct BraTS-style HDF5 inference uses the "
            "strict-loaded checkpoint and can compare an optional ground-truth mask. "
            "This API is an academic prototype, not a clinical diagnostic system."
        ),
        docs_url=None if is_production else "/docs",
        redoc_url=None if is_production else "/redoc",
        lifespan=lifespan,
    )
    application.state.model_manager = model_manager
    application.add_middleware(
        CORSMiddleware,
        allow_origins=app_settings.cors_origin_list,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "Accept", "Authorization"],
    )
    application.include_router(create_prediction_router(app_settings, model_manager))

    max_request_bytes = 4 * app_settings.max_upload_bytes + 128 * 1024

    @application.middleware("http")
    async def enforce_request_size(request, call_next):
        if request.url.path == "/api/predict" or request.url.path == "/api/predict/hdf5":
            content_length = request.headers.get("content-length")
            if content_length is not None:
                try:
                    request_size = int(content_length)
                except ValueError:
                    return JSONResponse(
                        status_code=400,
                        content={"detail": "Invalid Content-Length header."},
                    )
                if request_size > max_request_bytes:
                    return JSONResponse(
                        status_code=413,
                        content={"detail": "Request exceeds the configured upload limit."},
                    )
        return await call_next(request)

    @application.get("/", summary="API information", tags=["system"])
    async def root() -> dict[str, str]:
        return {
            "name": "Brain Tumor Segmentation API",
            "version": application.version,
            "status": "available",
            "documentation": "/docs",
        }

    @application.get("/health/live", summary="Process liveness", tags=["system"])
    async def liveness() -> dict[str, str]:
        return {"api_status": "ok", "status": "alive"}

    @application.get("/health/ready", summary="Model readiness", tags=["system"])
    async def readiness() -> JSONResponse:
        if model_manager.status == "ready":
            return JSONResponse(status_code=200, content={"api_status": "ok", **model_manager.health()})
        return JSONResponse(status_code=503, content={"api_status": "ok", **model_manager.health()})

    @application.get("/health", summary="API and model status", tags=["system"])
    async def health() -> dict[str, object]:
        return {"api_status": "ok", **model_manager.health()}

    return application


app = create_app()
