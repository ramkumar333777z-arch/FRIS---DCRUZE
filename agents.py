"""Agent execution endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Query

from app.api.deps import CurrentUser, DbSession
from app.models.enums import AgentName, ExecutionStatus
from app.schemas.cve import ExecutionOut
from app.services import inventory_service

router = APIRouter()


@router.get(
    "/executions",
    response_model=list[ExecutionOut],
    summary="Agent execution history",
    description=(
        "Every agent run for the organization, newest first, including failed and skipped "
        "runs with their reason. Nothing is hidden: a failure is as visible as a success."
    ),
)
def list_executions(
    db: DbSession,
    current_user: CurrentUser,
    device_id: int | None = Query(default=None, gt=0),
    agent_name: AgentName | None = Query(default=None),
    execution_status: ExecutionStatus | None = Query(default=None, alias="status"),
    limit: int = Query(default=20, ge=1, le=100),
) -> list[ExecutionOut]:
    executions = inventory_service.list_agent_executions(
        db,
        current_user.organization_id,
        device_id=device_id,
        status=execution_status,
        limit=100,
    )
    if agent_name is not None:
        executions = [item for item in executions if item.agent_name is agent_name]
    return [ExecutionOut.model_validate(item) for item in executions[:limit]]
