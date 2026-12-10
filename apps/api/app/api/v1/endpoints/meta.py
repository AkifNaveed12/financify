from fastapi import APIRouter

from app.core.config import get_settings
from app.services.explain import providers
from app.services.ml import MODEL_PATH

router = APIRouter(tags=["meta"])


@router.get("/meta")
def api_meta():
    s = get_settings()
    return {"data": {
        "api_version": "v1", "service_version": s.app_version,
        "supported_extensions": [".pdf", ".xlsx", ".csv", ".zip"],
        "max_file_size_bytes": s.max_file_bytes, "max_files_per_upload": s.max_files,
        "supported_currencies": ["PKR"],
        "processing": "synchronous",
        "capabilities": {"async_processing": False, "rag": False, "pdf_export": False,
                         "urdu_explanations": False,
                         "llm_explanations": bool(providers()),
                         "statistical_anomalies": MODEL_PATH.exists()},
        "mode": "demo" if s.demo_api_token else "standard"}}
