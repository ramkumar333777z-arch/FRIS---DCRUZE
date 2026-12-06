"""Dashboard aggregate endpoint."""

from __future__ import annotations

from fastapi import APIRouter

from app.api.deps import CurrentUser, DbSession
from app.schemas.dashboard import DashboardResponse
from app.schemas.device import AssessmentBrief
from app.schemas.discovery import ScanOut
from app.services import dashboard_service, inventory_service

router = APIRouter()


@router.get(
    "/summary",
    response_model=DashboardResponse,
    summary="Dashboard metrics",
    description=(
        "Counts, distributions and recent activity for the caller's organization. Every value "
        "is computed from stored rows; an empty organization returns zeros, not placeholders."
    ),
)
def dashboard_summary(db: DbSession, current_user: CurrentUser) -> DashboardResponse:
    organization_id = current_user.organization_id
    return DashboardResponse(
        stats=dashboard_service.build_stats(db, organization_id),
        recent_scans=[
            ScanOut.model_validate(scan)
            for scan in inventory_service.list_scans(db, organization_id, limit=5)
        ],
        recent_assessments=[
            AssessmentBrief.model_validate(assessment)
            for assessment in dashboard_service.latest_assessments(db, organization_id)[:5]
        ],
    )
