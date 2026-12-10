import json
import logging
import re
import time
import uuid

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request

_SAFE_RID = re.compile(r"^[A-Za-z0-9._-]{1,64}$")


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        out = {"ts": self.formatTime(record), "level": record.levelname,
               "logger": record.name, "msg": record.getMessage()}
        if record.exc_info:
            out["exc"] = self.formatException(record.exc_info)
        return json.dumps(out)


def setup_logging(level: str) -> None:
    handler = logging.StreamHandler()
    handler.setFormatter(JsonFormatter())
    logging.basicConfig(level=level, handlers=[handler], force=True)


class RequestIdMiddleware(BaseHTTPMiddleware):
    """Assigns X-Request-ID and logs method/path/status/latency only (no bodies, no headers)."""

    async def dispatch(self, request: Request, call_next):
        supplied = request.headers.get("x-request-id", "")
        rid = supplied if _SAFE_RID.match(supplied) else f"req_{uuid.uuid4().hex}"
        request.state.request_id = rid
        start = time.perf_counter()
        response = await call_next(request)
        response.headers["X-Request-ID"] = rid
        logging.getLogger("app.access").info(
            "%s %s %s %.1fms rid=%s", request.method, request.url.path, response.status_code,
            (time.perf_counter() - start) * 1000, rid)
        return response
