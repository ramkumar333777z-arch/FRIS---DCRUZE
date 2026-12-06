"""Blockchain audit endpoints."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import CurrentUser, DbSession, get_chain_client
from app.core.errors import NotFoundError
from app.models.enums import AuditStatus
from app.schemas.audit import AuditOut, AuditVerificationOut, ChainStatusOut
from app.services import blockchain_service
from app.services.blockchain_service import ChainClient

router = APIRouter()


def _audit_out(audit) -> AuditOut:
    return AuditOut(
        assessment_id=audit.risk_assessment_id,
        record_hash=audit.record_hash,
        status=audit.status,
        device_reference=audit.device_reference,
        firmware_sha256=audit.firmware_sha256,
        previous_record_hash=audit.previous_record_hash,
        network=audit.network,
        chain_id=audit.chain_id,
        contract_address=audit.contract_address,
        tx_hash=audit.tx_hash,
        block_number=audit.block_number,
        anchored_at=audit.anchored_at,
        error=audit.error,
    )


@router.get(
    "/status",
    response_model=ChainStatusOut,
    summary="Blockchain configuration status",
    description=(
        "Reports whether a chain is configured. The signing key is never included. "
        "When nothing is configured the reason explains which settings are missing."
    ),
)
def chain_status(_: CurrentUser) -> ChainStatusOut:
    return ChainStatusOut(**blockchain_service.chain_status())


@router.get(
    "/assessments/{assessment_id}",
    response_model=AuditOut,
    summary="Audit state for an assessment",
)
def get_audit(
    assessment_id: int, db: DbSession, current_user: CurrentUser
) -> AuditOut:
    try:
        audit = blockchain_service.get_audit(
            db, current_user.organization_id, assessment_id
        )
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc

    if audit is None:
        return AuditOut(
            assessment_id=assessment_id,
            record_hash="",
            status="not_anchored",
            error=None,
        )
    return _audit_out(audit)


@router.post(
    "/assessments/{assessment_id}/anchor",
    response_model=AuditOut,
    summary="Anchor an assessment on the configured chain",
    description=(
        "Sends one transaction carrying the assessment hash and pseudonymous "
        "references only. With no chain configured the audit row is stored as "
        "`not_configured` and no transaction hash is produced. Re-anchoring an "
        "already confirmed assessment returns the existing receipt."
    ),
)
def anchor_assessment(
    assessment_id: int,
    db: DbSession,
    current_user: CurrentUser,
    client: Annotated[ChainClient, Depends(get_chain_client)],
) -> AuditOut:
    try:
        audit = blockchain_service.anchor_assessment(
            db,
            organization_id=current_user.organization_id,
            assessment_id=assessment_id,
            client=client,
        )
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc

    if audit.status is AuditStatus.FAILED:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=audit.error or "The anchor transaction failed.",
        )
    return _audit_out(audit)


@router.post(
    "/assessments/{assessment_id}/verify",
    response_model=AuditVerificationOut,
    summary="Verify an assessment against the chain",
    description=(
        "Reads the chain and compares the stored record hash with the anchored one. "
        "A mismatch is reported as a mismatch, never as a pass."
    ),
)
def verify_assessment(
    assessment_id: int,
    db: DbSession,
    current_user: CurrentUser,
    client: Annotated[ChainClient, Depends(get_chain_client)],
) -> AuditVerificationOut:
    try:
        result = blockchain_service.verify_assessment(
            db,
            organization_id=current_user.organization_id,
            assessment_id=assessment_id,
            client=client,
        )
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc

    return AuditVerificationOut(
        assessment_id=assessment_id,
        status=result.status,
        message=result.message,
        record_hash=result.record_hash,
        tx_hash=result.tx_hash,
    )
