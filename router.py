"""v1 API router.

Each feature module exposes its own ``router`` and is mounted here, so the
application's URL layout stays in one readable place.
"""

from __future__ import annotations

from fastapi import APIRouter

from app.api.v1.routes import agents, audit, auth, dashboard, devices, scans, system

api_router = APIRouter()
api_router.include_router(system.router, prefix="/system", tags=["system"])
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(dashboard.router, prefix="/dashboard", tags=["dashboard"])
api_router.include_router(devices.router, prefix="/devices", tags=["devices"])
api_router.include_router(scans.router, prefix="/scans", tags=["discovery"])
api_router.include_router(agents.router, prefix="/agents", tags=["agents"])
api_router.include_router(audit.router, prefix="/audit", tags=["audit"])
