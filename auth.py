"""Authentication endpoints: register, login, current user.

Login follows OAuth2's password grant (form-encoded ``username``/``password``),
which is what the OpenAPI "Authorize" button sends. ``username`` carries the
email address.
"""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm

from app.api.deps import CurrentUser, DbSession
from app.core.errors import AuthenticationError, ConflictError
from app.schemas.auth import AuthResponse, RegisterRequest, UserOut
from app.services.auth_service import authenticate_user, issue_session, register_user

router = APIRouter()


def _session_response(user, token: str, expires_at) -> AuthResponse:
    return AuthResponse(
        access_token=token,
        expires_at=expires_at,
        user=UserOut.model_validate(user),
    )


@router.post(
    "/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create an organization and its owner account",
    description=(
        "Creates a new organization and its first user with the `owner` role, then "
        "returns a signed access token so the client can enter the dashboard directly."
    ),
)
def register(payload: RegisterRequest, db: DbSession) -> AuthResponse:
    try:
        user = register_user(db, payload)
    except ConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc

    token, expires_at = issue_session(user)
    return _session_response(user, token, expires_at)


@router.post(
    "/login",
    response_model=AuthResponse,
    summary="Sign in with email and password",
    description=(
        "OAuth2 password grant. Send `username` (your email) and `password` as form fields."
    ),
)
def login(
    form: Annotated[OAuth2PasswordRequestForm, Depends()],
    db: DbSession,
) -> AuthResponse:
    try:
        user = authenticate_user(db, form.username, form.password)
    except AuthenticationError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    token, expires_at = issue_session(user)
    return _session_response(user, token, expires_at)


@router.get(
    "/me",
    response_model=UserOut,
    summary="Current user",
    description="Returns the account behind the bearer token. Used to validate a stored session.",
)
def read_current_user(current_user: CurrentUser) -> UserOut:
    return UserOut.model_validate(current_user)
