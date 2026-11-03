"""Register / login / logout and the current user's settings (/me)."""
import math

from fastapi import APIRouter, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.db import utcnow
from app.models import User
from app.schemas.auth import LoginIn, MePatch, RegisterIn, UserOut
from app.services.auth import (
    CurrentUser,
    DbDep,
    SettingsDep,
    clear_session_cookie,
    hash_password,
    set_session_cookie,
    verify_password,
)

router = APIRouter(tags=["auth"])


@router.post("/auth/register", response_model=UserOut, status_code=status.HTTP_201_CREATED,
             responses={409: {"description": "username_taken"}})
def register(body: RegisterIn, response: Response, db: DbDep, settings: SettingsDep) -> User:
    if db.scalar(select(User.id).where(User.username == body.username)) is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, "username_taken")
    user = User(username=body.username, password_hash=hash_password(body.password))
    db.add(user)
    try:
        db.commit()
    except IntegrityError:  # lost a race with an identical registration
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "username_taken") from None
    set_session_cookie(response, user.id, settings)
    return user


@router.post("/auth/login", response_model=UserOut,
             responses={401: {"description": "bad_credentials"}, 429: {"description": "rate_limited"}})
def login(body: LoginIn, request: Request, response: Response, db: DbDep,
          settings: SettingsDep) -> User:
    ip = request.client.host if request.client else "unknown"
    wait = request.app.state.login_limiter.hit(ip)
    if wait is not None:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "rate_limited",
                            headers={"Retry-After": str(math.ceil(wait))})
    user = db.scalar(select(User).where(User.username == body.username.lower()))
    if not verify_password(user.password_hash if user else None, body.password):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "bad_credentials")
    set_session_cookie(response, user.id, settings)
    return user


@router.post("/auth/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response, settings: SettingsDep) -> None:
    clear_session_cookie(response, settings)


@router.get("/me", response_model=UserOut, responses={401: {"description": "not_authenticated"}})
def read_me(user: CurrentUser) -> User:
    return user


@router.patch("/me", response_model=UserOut, responses={401: {"description": "not_authenticated"}})
def update_me(body: MePatch, user: CurrentUser, db: DbDep) -> User:
    changes = body.model_dump(exclude_unset=True, exclude_none=True)
    if changes.pop("onboarded", False) and user.onboarded_at is None:
        user.onboarded_at = utcnow()
    for field, value in changes.items():
        setattr(user, field, value)
    db.commit()
    return user
