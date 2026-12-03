import logging
import re
import time
import uuid
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import (
    admin,
    device_protocol,
    devices,
    elderly,
    health,
    invitations,
    journal,
    me,
    notifications,
    schedules,
    ws,
)
from app.core.body_limit import BodySizeLimitMiddleware
from app.core.config import get_settings
from app.core.errors import UnhandledErrorMiddleware, install_error_handlers
from app.core.logging import configure_logging, request_id_var
from app.core.timing import correlation_id_var
from app.db.session import get_background_engine, get_background_sessionmaker, get_engine, warm_pool
from app.services.background import start_background_tasks, stop_background_tasks

settings = get_settings()  # only used to configure the app object itself
configure_logging(settings.log_level, settings.log_json)
logger = logging.getLogger("app")


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    await warm_pool()
    tasks = start_background_tasks(get_background_sessionmaker(), settings) if settings.enable_background_tasks else []
    logger.info("startup", extra={"background_tasks": len(tasks), "auth_mode": settings.auth_mode})
    if settings.provisioning_token_too_short:
        logger.warning("provisioning_disabled_token_too_short")
    try:
        yield
    finally:
        await stop_background_tasks(tasks)
        await get_engine().dispose()  # creating the engine is lazy; no connection is opened
        await get_background_engine().dispose()


# None removes the route: a hosted API does not publish its full surface (audit S7).
_docs = settings.docs_enabled
app = FastAPI(
    title=settings.app_name,
    debug=settings.debug,
    lifespan=lifespan,
    docs_url="/docs" if _docs else None,
    redoc_url="/redoc" if _docs else None,
    openapi_url="/openapi.json" if _docs else None,
)
install_error_handlers(app)

# Added before CORS so they run inside it: their 500/503/409 and 413 responses then carry the
# CORS headers (Expo web reads them; B2 in docs/PROJECT_STATUS.md).
app.add_middleware(UnhandledErrorMiddleware)
app.add_middleware(BodySizeLimitMiddleware, max_bytes=settings.max_request_body_bytes)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def request_logging(request: Request, call_next: Callable[[Request], Awaitable[Response]]) -> Response:
    request_id = _safe_correlation_id(request.headers.get("x-request-id")) or uuid.uuid4().hex
    correlation_id = _safe_correlation_id(request.headers.get("x-correlation-id")) or request_id
    token = request_id_var.set(request_id)
    correlation_token = correlation_id_var.set(correlation_id)
    started = time.perf_counter()
    try:
        response = await call_next(request)
    finally:
        request_id_var.reset(token)
        correlation_id_var.reset(correlation_token)
    response.headers["X-Request-ID"] = request_id
    # Path only: query strings and headers (device keys, tokens) are never logged.
    logger.info(
        "http_request",
        extra={
            "request_id": request_id,
            "correlation_id": correlation_id,
            "method": request.method,
            "path": request.url.path,
            "status": response.status_code,
            "duration_ms": round((time.perf_counter() - started) * 1000, 1),
        },
    )
    return response


_CORRELATION_ID = re.compile(r"^[A-Za-z0-9._:-]{1,64}$")


def _safe_correlation_id(value: str | None) -> str | None:
    """Client-supplied ids end up in logs, so only short opaque tokens are kept."""
    return value if value and _CORRELATION_ID.match(value) else None


app.include_router(health.router)
app.include_router(ws.router)

api_v1 = APIRouter(prefix="/api/v1")
api_v1.include_router(me.router)
api_v1.include_router(device_protocol.router)
api_v1.include_router(devices.router)
api_v1.include_router(schedules.router)
api_v1.include_router(elderly.router)
api_v1.include_router(invitations.router)
api_v1.include_router(journal.router)
api_v1.include_router(notifications.router)
api_v1.include_router(admin.router)
app.include_router(api_v1)
