"""Shared FastAPI dependencies (authentication in Phase 2)."""

from __future__ import annotations

from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import TokenError, decode_access_token
from app.database.session import get_db
from app.models.user import User
from app.services.nmap_runner import NmapRunner
from app.services.nvd_client import NvdClient

# tokenUrl is what Swagger's "Authorize" button posts to.
oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl=f"{get_settings().API_V1_PREFIX}/auth/login",
    auto_error=False,
)

DbSession = Annotated[Session, Depends(get_db)]

_UNAUTHORIZED_HEADERS = {"WWW-Authenticate": "Bearer"}


def get_current_user(
    db: DbSession,
    token: Annotated[str | None, Depends(oauth2_scheme)] = None,
) -> User:
    """Resolve the bearer token to an active user, or answer 401."""
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
            headers=_UNAUTHORIZED_HEADERS,
        )

    try:
        claims = decode_access_token(token)
    except TokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
            headers=_UNAUTHORIZED_HEADERS,
        ) from exc

    try:
        user_id = int(str(claims.get("sub")))
    except (TypeError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid session token.",
            headers=_UNAUTHORIZED_HEADERS,
        ) from exc

    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="This account is no longer active.",
            headers=_UNAUTHORIZED_HEADERS,
        )

    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def get_nmap_runner() -> NmapRunner:
    """Discovery dependency. Tests override this to inject a stub runner."""
    return NmapRunner()


def get_nvd_client() -> NvdClient:
    """CVE agent dependency. Tests override this to avoid network calls."""
    return NvdClient()


def get_chain_client():
    """Blockchain audit dependency. Tests override this with a stub chain."""
    from app.services.blockchain_service import Web3ChainClient

    return Web3ChainClient(get_settings())
