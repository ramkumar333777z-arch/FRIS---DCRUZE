"""Device inventory endpoints: registration, lookup and firmware metadata."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile, status
from sqlalchemy import func, select

from app.api.deps import CurrentUser, DbSession, get_nvd_client
from app.core.errors import (
    ConflictError,
    NotFoundError,
    PayloadTooLargeError,
    RequestValidationError,
)
from app.models.device import Device
from app.models.enums import (
    DataSource,
    DeviceStatus,
    DeviceType,
    ExecutionStatus,
    RecommendationStatus,
)
from app.models.recommendation import SecurityRecommendation
from app.models.vulnerability import Vulnerability
from app.schemas.cve import CveLookupResponse, ExecutionOut, VulnerabilityOut
from app.schemas.device import AssessmentBrief, DeviceCreate, DeviceDetail, DeviceOut, DevicePage
from app.schemas.firmware import FirmwareAnalysisOut, FirmwareCreate, FirmwareOut
from app.schemas.patch import PatchVerificationOut, PatchVerificationResponse
from app.schemas.recommendation import (
    RecommendationGenerationOut,
    RecommendationOut,
)
from app.schemas.risk import AgentRunOut, AssessmentResponse, RiskAssessmentOut
from app.services import (
    cve_service,
    firmware_service,
    inventory_service,
    orchestrator_service,
    patch_service,
    recommendation_service,
    report_service,
)
from app.services.nvd_client import NvdClient

router = APIRouter()


@router.get(
    "",
    response_model=DevicePage,
    summary="List devices",
    description=(
        "Devices for the caller's organization, with optional type, status and text filters."
    ),
)
def list_devices(
    db: DbSession,
    current_user: CurrentUser,
    device_type: DeviceType | None = Query(
        default=None, description="Filter by device category"
    ),
    device_status: DeviceStatus | None = Query(
        default=None, alias="status", description="Filter by assessment status"
    ),
    search: str | None = Query(
        default=None, max_length=100, description="Name, vendor, model or IP"
    ),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
) -> DevicePage:
    organization_id = current_user.organization_id
    items = inventory_service.list_devices(
        db,
        organization_id,
        device_type=device_type,
        status=device_status,
        search=search,
        limit=limit,
        offset=offset,
    )
    total = inventory_service.count_devices(
        db,
        organization_id,
        device_type=device_type,
        status=device_status,
        search=search,
    )
    return DevicePage(
        items=[DeviceOut.model_validate(item) for item in items],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.post(
    "",
    response_model=DeviceOut,
    status_code=status.HTTP_201_CREATED,
    summary="Register a device manually",
    description=(
        "Adds a device without scanning — useful for isolated networks and for "
        "pre-registering inventory. Records are marked as manual data."
    ),
)
def create_device(payload: DeviceCreate, db: DbSession, current_user: CurrentUser) -> DeviceOut:
    organization_id = current_user.organization_id

    if payload.ip_address:
        existing_ip = db.scalar(
            select(Device.id).where(
                Device.organization_id == organization_id,
                Device.ip_address == payload.ip_address,
            )
        )
        if existing_ip is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"{payload.ip_address} is already registered in this organization.",
            )

    if payload.mac_address:
        existing_mac = db.scalar(
            select(Device.id).where(
                Device.organization_id == organization_id,
                Device.mac_address == payload.mac_address,
            )
        )
        if existing_mac is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"{payload.mac_address} is already registered in this organization.",
            )

    device = Device(
        organization_id=organization_id,
        name=payload.name,
        manufacturer=payload.manufacturer,
        model_number=payload.model_number,
        ip_address=payload.ip_address,
        mac_address=payload.mac_address,
        device_type=payload.device_type,
        os_version=payload.os_version,
        current_firmware_version=payload.current_firmware_version,
        importance=payload.importance,
        assessment_status=(
            DeviceStatus.ASSESSMENT_PENDING
            if payload.current_firmware_version
            else DeviceStatus.DISCOVERED
        ),
        data_source=DataSource.MANUAL,
        open_services=[],
        notes=payload.notes,
    )
    db.add(device)
    db.commit()
    db.refresh(device)
    return DeviceOut.model_validate(device)


@router.get(
    "/{device_id}",
    response_model=DeviceDetail,
    summary="Device detail",
    description="One device with its firmware records, latest assessment and open findings count.",
)
def get_device(device_id: int, db: DbSession, current_user: CurrentUser) -> DeviceDetail:
    organization_id = current_user.organization_id
    device = inventory_service.get_device(db, organization_id, device_id)
    if device is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found.")

    firmware_records = inventory_service.list_firmware_records(db, organization_id, device_id)
    assessment = inventory_service.latest_assessment(db, organization_id, device_id)

    vulnerability_count = int(
        db.scalar(
            select(func.count())
            .select_from(Vulnerability)
            .where(
                Vulnerability.organization_id == organization_id,
                Vulnerability.device_id == device_id,
            )
        )
        or 0
    )
    open_recommendations = int(
        db.scalar(
            select(func.count())
            .select_from(SecurityRecommendation)
            .where(
                SecurityRecommendation.organization_id == organization_id,
                SecurityRecommendation.device_id == device_id,
                SecurityRecommendation.status.in_(
                    [RecommendationStatus.OPEN, RecommendationStatus.IN_PROGRESS]
                ),
            )
        )
        or 0
    )

    return DeviceDetail(
        **DeviceOut.model_validate(device).model_dump(),
        firmware_records=[FirmwareOut.model_validate(record) for record in firmware_records],
        latest_assessment=AssessmentBrief.model_validate(assessment) if assessment else None,
        vulnerability_count=vulnerability_count,
        open_recommendations=open_recommendations,
    )


@router.get(
    "/{device_id}/firmware",
    response_model=list[FirmwareOut],
    summary="Firmware records for a device",
    description="Every firmware version recorded for the device, newest collection first.",
)
def list_firmware(device_id: int, db: DbSession, current_user: CurrentUser) -> list[FirmwareOut]:
    organization_id = current_user.organization_id
    if inventory_service.get_device(db, organization_id, device_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found.")
    records = inventory_service.list_firmware_records(db, organization_id, device_id)
    return [FirmwareOut.model_validate(record) for record in records]


@router.post(
    "/{device_id}/firmware",
    response_model=FirmwareOut,
    status_code=status.HTTP_201_CREATED,
    summary="Record firmware metadata",
    description=(
        "Stores a version reported for the device. The record stays `unverified` until the "
        "artifact itself is uploaded to the verification endpoint."
    ),
)
def add_firmware(
    device_id: int, payload: FirmwareCreate, db: DbSession, current_user: CurrentUser
) -> FirmwareOut:
    try:
        record = firmware_service.add_firmware_metadata(
            db,
            organization_id=current_user.organization_id,
            device_id=device_id,
            payload=payload,
        )
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    return FirmwareOut.model_validate(record)


@router.post(
    "/{device_id}/firmware/{firmware_id}/verify",
    response_model=FirmwareOut,
    summary="Verify a firmware artifact",
    description=(
        "Upload the firmware image. The server computes its SHA-256, compares it with any hash "
        "already on record, marks the record verified and then discards the bytes."
    ),
)
async def verify_firmware(
    device_id: int,
    firmware_id: int,
    db: DbSession,
    current_user: CurrentUser,
    upload: Annotated[UploadFile, File(description="Firmware image to hash (max 32 MB)")],
) -> FirmwareOut:
    try:
        record = await firmware_service.verify_firmware_artifact(
            db,
            organization_id=current_user.organization_id,
            device_id=device_id,
            firmware_id=firmware_id,
            upload=upload,
        )
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except PayloadTooLargeError as exc:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail=str(exc)
        ) from exc
    except RequestValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)
        ) from exc
    return FirmwareOut.model_validate(record)


@router.post(
    "/{device_id}/firmware/{firmware_id}/analyze",
    response_model=FirmwareAnalysisOut,
    summary="Run the Firmware Analysis Agent",
    description=(
        "Inspects an uploaded firmware artifact: container type, whole-file and block entropy, "
        "embedded filesystem signatures, component versions found in strings, and observable "
        "indicators. Omitting the file records a `skipped` result with its reason. The bytes "
        "are analysed in memory and never stored."
    ),
    responses={
        200: {"description": "completed, partial, or skipped with the reason in limitations"},
        409: {"description": "the artifact does not match the recorded SHA-256"},
        413: {"description": "artifact larger than MAX_FIRMWARE_UPLOAD_BYTES"},
    },
)
async def analyze_firmware(
    device_id: int,
    firmware_id: int,
    db: DbSession,
    current_user: CurrentUser,
    upload: Annotated[UploadFile | None, File(description="Firmware image to inspect")] = None,
) -> FirmwareAnalysisOut:
    try:
        analysis = await firmware_service.analyze_firmware_artifact(
            db,
            organization_id=current_user.organization_id,
            device_id=device_id,
            firmware_id=firmware_id,
            upload=upload,
        )
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except PayloadTooLargeError as exc:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail=str(exc)
        ) from exc
    except RequestValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)
        ) from exc
    return FirmwareAnalysisOut.model_validate(analysis)


@router.get(
    "/{device_id}/firmware/{firmware_id}/analyses",
    response_model=list[FirmwareAnalysisOut],
    summary="Firmware analyses for a record",
    description="Every analysis run for this firmware record, newest first, including skips.",
)
def list_firmware_analyses(
    device_id: int, firmware_id: int, db: DbSession, current_user: CurrentUser
) -> list[FirmwareAnalysisOut]:
    from app.models.firmware import FirmwareAnalysis

    analyses = db.scalars(
        select(FirmwareAnalysis)
        .where(
            FirmwareAnalysis.organization_id == current_user.organization_id,
            FirmwareAnalysis.device_id == device_id,
            FirmwareAnalysis.firmware_record_id == firmware_id,
        )
        .order_by(FirmwareAnalysis.created_at.desc(), FirmwareAnalysis.id.desc())
    )
    return [FirmwareAnalysisOut.model_validate(analysis) for analysis in analyses]


@router.get(
    "/{device_id}/vulnerabilities",
    response_model=list[VulnerabilityOut],
    summary="CVE findings for a device",
    description=(
        "Stored findings, most severe first. Each row carries the CPE that matched and "
        "whether the match is verified or partial."
    ),
)
def list_vulnerabilities(
    device_id: int, db: DbSession, current_user: CurrentUser
) -> list[VulnerabilityOut]:
    organization_id = current_user.organization_id
    if inventory_service.get_device(db, organization_id, device_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found.")
    return [
        VulnerabilityOut.model_validate(finding)
        for finding in cve_service.list_findings(db, organization_id, device_id)
    ]


@router.post(
    "/{device_id}/cve-lookup",
    response_model=CveLookupResponse,
    summary="Run the CVE Intelligence Agent",
    description=(
        "Queries the NVD 2.0 API, matches the returned CPE entries against this device's "
        "vendor, model and current firmware version, and stores confirmed matches. The "
        "execution record is stored even when the lookup fails or is skipped."
    ),
    responses={
        200: {"description": "completed, or skipped with the reason in execution.output_summary"},
        502: {"description": "NVD could not be queried; no findings were written"},
    },
)
def run_cve_lookup(
    device_id: int,
    db: DbSession,
    current_user: CurrentUser,
    response: Response,
    client: Annotated[NvdClient, Depends(get_nvd_client)],
) -> CveLookupResponse:
    try:
        result = cve_service.run_cve_lookup(
            db,
            organization_id=current_user.organization_id,
            device_id=device_id,
            client=client,
        )
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc

    if result.execution.status is ExecutionStatus.FAILED:
        response.status_code = status.HTTP_502_BAD_GATEWAY

    return CveLookupResponse(
        execution=ExecutionOut.model_validate(result.execution),
        findings=[VulnerabilityOut.model_validate(finding) for finding in result.findings],
    )


def _patch_out(verification, cve_id: str | None) -> PatchVerificationOut:
    return PatchVerificationOut.model_validate(verification).model_copy(
        update={"cve_id": cve_id}
    )


@router.post(
    "/{device_id}/patch-verification",
    response_model=PatchVerificationResponse,
    summary="Run the Patch Verification Agent",
    description=(
        "Checks every stored CVE finding for this device against NVD's affected range and "
        "the firmware installed now. A version outside the range is only called `fixed` "
        "when the CVE carries an advisory reference; a newer version alone is "
        "`verification_required`. Nothing to check is recorded as skipped with its reason."
    ),
    responses={
        200: {"description": "completed, partial, or skipped with the reason"},
        502: {"description": "NVD could not be queried; no patch status was written"},
    },
)
def run_patch_verification(
    device_id: int,
    db: DbSession,
    current_user: CurrentUser,
    response: Response,
    client: Annotated[NvdClient, Depends(get_nvd_client)],
) -> PatchVerificationResponse:
    try:
        result = patch_service.run_patch_verification(
            db,
            organization_id=current_user.organization_id,
            device_id=device_id,
            client=client,
        )
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc

    if result.execution.status is ExecutionStatus.FAILED:
        response.status_code = status.HTTP_502_BAD_GATEWAY

    return PatchVerificationResponse(
        execution=ExecutionOut.model_validate(result.execution),
        verifications=[
            _patch_out(entry.verification, entry.cve_id) for entry in result.entries
        ],
    )


@router.get(
    "/{device_id}/patch-verifications",
    response_model=list[PatchVerificationOut],
    summary="Patch status for a device",
    description=(
        "Every stored patch classification for this device, newest first, with the CVE it "
        "belongs to and the notes that justify the status."
    ),
)
def list_patch_verifications(
    device_id: int, db: DbSession, current_user: CurrentUser
) -> list[PatchVerificationOut]:
    if inventory_service.get_device(db, current_user.organization_id, device_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found.")
    return [
        _patch_out(verification, cve_id)
        for verification, cve_id in patch_service.list_verifications(
            db, current_user.organization_id, device_id
        )
    ]


@router.post(
    "/{device_id}/assessments",
    response_model=AssessmentResponse,
    summary="Run a full assessment",
    description=(
        "Runs the CVE, firmware analysis and patch agents in order, isolating each "
        "agent's errors, then stores a risk score with the full factor breakdown. "
        "The score is the sum of its stored factors (clamped at 100), so it can be "
        "recomputed from the assessment itself."
    ),
    responses={
        200: {"description": "assessment stored; individual agents may have failed"},
        502: {"description": "every agent failed; no assessment was stored"},
    },
)
async def run_assessment(
    device_id: int,
    db: DbSession,
    current_user: CurrentUser,
    client: Annotated[NvdClient, Depends(get_nvd_client)],
) -> AssessmentResponse:
    try:
        result = await orchestrator_service.run_assessment(
            db,
            organization_id=current_user.organization_id,
            device_id=device_id,
            user_id=current_user.id,
            client=client,
        )
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc

    if result.assessment is None:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=result.execution.error or "Every agent failed; no assessment was stored.",
        )

    return AssessmentResponse(
        execution=ExecutionOut.model_validate(result.execution),
        assessment=RiskAssessmentOut.model_validate(result.assessment),
        agents=[
            AgentRunOut(
                agent=run.agent,
                status=run.status,
                detail=run.detail,
                execution_id=run.execution_id,
            )
            for run in result.agents
        ],
    )


@router.get(
    "/{device_id}/assessments",
    response_model=list[RiskAssessmentOut],
    summary="Assessment history for a device",
    description="Stored assessments, newest first, each with the factors that produced its score.",
)
def list_assessments(
    device_id: int, db: DbSession, current_user: CurrentUser
) -> list[RiskAssessmentOut]:
    if inventory_service.get_device(db, current_user.organization_id, device_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found.")
    return [
        RiskAssessmentOut.model_validate(assessment)
        for assessment in orchestrator_service.list_assessments(
            db, current_user.organization_id, device_id
        )
    ]


@router.get(
    "/{device_id}/recommendations",
    response_model=list[RecommendationOut],
    summary="Recommendations for a device",
    description=(
        "Stored recommendations, newest first. Each one names the row that justifies it in "
        "`evidence_source`."
    ),
)
def list_recommendations(
    device_id: int, db: DbSession, current_user: CurrentUser
) -> list[RecommendationOut]:
    organization_id = current_user.organization_id
    if inventory_service.get_device(db, organization_id, device_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found.")
    return [
        RecommendationOut.model_validate(record)
        for record in recommendation_service.list_recommendations(
            db, organization_id, device_id
        )
    ]


@router.post(
    "/{device_id}/recommendations",
    response_model=RecommendationGenerationOut,
    summary="Generate recommendations from stored rows",
    description=(
        "Runs the rule set against the latest assessment, stored CVE findings, patch "
        "classifications, firmware evidence state, the newest analysis and the recorded "
        "open services. Re-running refreshes the evidence but never reopens a recommendation "
        "you moved to `resolved`."
    ),
    responses={
        200: {"description": "recommendations stored per rule, with the evidence for each"},
        409: {"description": "no assessment is stored, so there is nothing to derive from"},
    },
)
def generate_recommendations(
    device_id: int, db: DbSession, current_user: CurrentUser
) -> RecommendationGenerationOut:
    try:
        records, created = recommendation_service.generate_recommendations(
            db, organization_id=current_user.organization_id, device_id=device_id
        )
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc

    assessment = inventory_service.latest_assessment(
        db, current_user.organization_id, device_id
    )
    return RecommendationGenerationOut(
        assessment_id=assessment.id if assessment else 0,
        created=created,
        recommendations=[RecommendationOut.model_validate(record) for record in records],
    )


@router.get(
    "/{device_id}/report.pdf",
    response_class=Response,
    summary="Download a PDF report",
    description=(
        "Renders the latest stored assessment, findings, patch states, recommendations, "
        "firmware analysis and audit state for this device. No new lookup is made while "
        "the report is generated."
    ),
    responses={
        200: {"content": {"application/pdf": {}}, "description": "PDF document"},
        409: {"description": "no assessment is stored for this device"},
    },
)
def download_report(
    device_id: int, db: DbSession, current_user: CurrentUser
) -> Response:
    try:
        filename, content = report_service.build_device_report(
            db, organization_id=current_user.organization_id, device_id=device_id
        )
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc

    return Response(
        content=content,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
