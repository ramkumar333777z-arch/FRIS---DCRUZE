"""System endpoints: liveness, readiness and a machine-readable module map."""

from __future__ import annotations

from datetime import UTC, datetime

from fastapi import APIRouter, Response, status

from app.core.config import get_settings
from app.schemas.system import HealthResponse, SystemInfoResponse
from app.services.system_service import check_database, current_phase, module_statuses

router = APIRouter()


@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Service health",
    description=(
        "Returns 200 with status 'ok' when the API and database are both usable, "
        "and 503 with status 'degraded' when a dependency is down."
    ),
)
def health(response: Response) -> HealthResponse:
    settings = get_settings()
    database = check_database(settings)
    healthy = database.status == "connected"

    if not healthy:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE

    return HealthResponse(
        status="ok" if healthy else "degraded",
        service=settings.APP_NAME,
        version=settings.APP_VERSION,
        environment=settings.ENVIRONMENT,
        timestamp=datetime.now(UTC),
        database=database,
    )


@router.get(
    "/info",
    response_model=SystemInfoResponse,
    summary="Build and module information",
    description="Describes the running build and which modules are available today.",
)
def info() -> SystemInfoResponse:
    settings = get_settings()
    prefix = settings.API_V1_PREFIX
    return SystemInfoResponse(
        name=settings.APP_NAME,
        version=settings.APP_VERSION,
        environment=settings.ENVIRONMENT,
        phase=current_phase(),
        api_prefix=prefix,
        docs_url="/docs",
        database=check_database(settings),
        modules=module_statuses(),
    )
