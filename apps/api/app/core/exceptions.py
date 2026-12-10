import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

log = logging.getLogger("app.errors")

_HTTP_CODES = {
    400: "BAD_REQUEST",
    401: "UNAUTHENTICATED",
    403: "FORBIDDEN",
    404: "NOT_FOUND",
    405: "METHOD_NOT_ALLOWED",
    409: "CONFLICT",
    413: "FILE_TOO_LARGE",
    415: "UNSUPPORTED_MEDIA_TYPE",
    429: "RATE_LIMIT_EXCEEDED",
    501: "NOT_IMPLEMENTED",
    503: "SERVICE_UNAVAILABLE",
}


class ApiError(Exception):
    """Raise for any expected failure; rendered as the standard error envelope."""

    def __init__(self, status_code: int, code: str, message: str, details: list | None = None):
        self.status_code, self.code, self.message, self.details = (
            status_code, code, message, details or [])


def _envelope(request: Request, status: int, code: str, message: str, details: list):
    rid = getattr(request.state, "request_id", None)
    return JSONResponse(
        status_code=status,
        content={"error": {"code": code, "message": message, "request_id": rid,
                           "details": details}},
    )


def not_implemented(feature: str) -> ApiError:
    return ApiError(501, "NOT_IMPLEMENTED", f"{feature} is not available yet.")


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def _api_error(request: Request, exc: ApiError):
        return _envelope(request, exc.status_code, exc.code, exc.message, exc.details)

    @app.exception_handler(StarletteHTTPException)
    async def _http_error(request: Request, exc: StarletteHTTPException):
        code = _HTTP_CODES.get(exc.status_code, "HTTP_ERROR")
        msg = exc.detail if isinstance(exc.detail, str) else "Request failed."
        return _envelope(request, exc.status_code, code, msg, [])

    @app.exception_handler(RequestValidationError)
    async def _validation_error(request: Request, exc: RequestValidationError):
        details = [{"field": ".".join(str(p) for p in e["loc"] if p not in ("body", "query",
                                                                              "path")),
                    "issue": e["msg"]} for e in exc.errors()]
        return _envelope(request, 422, "VALIDATION_ERROR",
                         "The request contains invalid fields.", details)

    @app.exception_handler(Exception)
    async def _unhandled(request: Request, exc: Exception):
        # Full detail stays server-side; client gets a safe message + request id.
        log.exception("unhandled_error request_id=%s", getattr(request.state, "request_id", None))
        return _envelope(request, 500, "INTERNAL_ERROR", "An unexpected error occurred.", [])
