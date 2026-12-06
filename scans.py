"""Discovery endpoints: start an authorised scan, list and read scan history."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select

from app.api.deps import CurrentUser, DbSession, get_nmap_runner
from app.core.config import get_settings
from app.core.netguard import TargetRejected, parse_target
from app.models.enums import ScanStatus
from app.models.scan import ScanHistory
from app.schemas.device import DeviceOut
from app.schemas.discovery import ScanOut, ScanRequest, ScanResult
from app.services import inventory_service
from app.services.discovery_service import run_discovery
from app.services.nmap_runner import HostDiscovery, NmapError, NmapUnavailable

router = APIRouter()


@router.post(
    "",
    response_model=ScanResult,
    status_code=status.HTTP_201_CREATED,
    summary="Run an authorised discovery scan",
    description=(
        "Validates the target, then runs Nmap with a fixed, non-invasive profile. Hosts that "
        "respond are added to the inventory or refreshed if already known. The caller must "
        "confirm authorisation; ranges outside private address space are refused by default."
    ),
    responses={
        422: {"description": "Target rejected by the scope rules, or authorisation not confirmed."},
        502: {"description": "Nmap ran but failed; the failed attempt is stored in scan history."},
        503: {"description": "Nmap is not installed on the server."},
    },
)
def create_scan(
    payload: ScanRequest,
    db: DbSession,
    current_user: CurrentUser,
    runner: Annotated[HostDiscovery, Depends(get_nmap_runner)],
) -> ScanResult:
    settings = get_settings()
    try:
        target = parse_target(
            payload.target_range,
            max_hosts=settings.MAX_HOSTS_PER_SCAN,
            allow_non_private=settings.ALLOW_NON_PRIVATE_SCAN_TARGETS,
        )
    except TargetRejected as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)
        ) from exc

    try:
        outcome = run_discovery(
            db,
            organization_id=current_user.organization_id,
            requested_by_user_id=current_user.id,
            target_range=target.cidr,
            service_detection=payload.service_detection,
            runner=runner,
        )
    except NmapUnavailable as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)
        ) from exc
    except NmapError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    return ScanResult(
        scan=ScanOut.model_validate(outcome.scan),
        devices=[DeviceOut.model_validate(device) for device in outcome.devices],
    )


@router.get(
    "",
    response_model=list[ScanOut],
    summary="Scan history",
    description="Discovery runs for the caller's organization, most recent first.",
)
def list_scans(
    db: DbSession,
    current_user: CurrentUser,
    limit: int = Query(default=20, ge=1, le=100),
) -> list[ScanOut]:
    scans = inventory_service.list_scans(db, current_user.organization_id, limit=limit)
    return [ScanOut.model_validate(scan) for scan in scans]


@router.get(
    "/{scan_id}",
    response_model=ScanOut,
    summary="Scan detail",
    description="One stored scan, including its error message if it failed.",
)
def get_scan(scan_id: int, db: DbSession, current_user: CurrentUser) -> ScanOut:
    scan = db.scalar(
        select(ScanHistory).where(
            ScanHistory.id == scan_id,
            ScanHistory.organization_id == current_user.organization_id,
        )
    )
    if scan is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scan not found.")
    if scan.status is ScanStatus.RUNNING:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="That scan is still running; refresh in a moment.",
        )
    return ScanOut.model_validate(scan)
