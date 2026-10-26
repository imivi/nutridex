from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
import sqlite3
from db import get_db
from schemas import UserCreate, UserLogin, UserResponse
from services.user_service import (
    create_user,
    get_user_by_username,
    verify_user_credentials,
)
from services.session_service import create_session, delete_session
from auth import get_current_user, SESSION_COOKIE_NAME

SESSION_MAX_AGE = 30 * 24 * 60 * 60  # 30 days in seconds

router = APIRouter(prefix="/users", tags=["Users"])


def set_session_cookie(response: Response, session_id: str, is_secure: bool = False):
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=session_id,
        max_age=SESSION_MAX_AGE,
        httponly=True,
        samesite="lax",
        secure=is_secure,
        path="/",
    )


@router.post("", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register_user(
    user_data: UserCreate,
    response: Response,
    request: Request,
    db: sqlite3.Connection = Depends(get_db),
):
    existing = get_user_by_username(db, user_data.username)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username already registered",
        )
    user = create_user(db, user_data.username, user_data.password)
    session_id = create_session(db, user["id"])
    set_session_cookie(response, session_id, is_secure=request.url.scheme == "https")
    return user


@router.post("/login", response_model=UserResponse)
def login_user(
    credentials: UserLogin,
    response: Response,
    request: Request,
    db: sqlite3.Connection = Depends(get_db),
):
    user = verify_user_credentials(db, credentials.username, credentials.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
        )
    session_id = create_session(db, user["id"])
    set_session_cookie(response, session_id, is_secure=request.url.scheme == "https")
    return user


@router.post("/logout")
def logout_user(
    response: Response,
    request: Request,
    db: sqlite3.Connection = Depends(get_db),
):
    session_id = request.cookies.get(SESSION_COOKIE_NAME)
    if not session_id:
        auth_header = request.headers.get("Authorization")
        if auth_header:
            parts = auth_header.split()
            if len(parts) == 2 and parts[0].lower() in ("bearer", "session"):
                session_id = parts[1]
    if session_id:
        delete_session(db, session_id)
    response.delete_cookie(key=SESSION_COOKIE_NAME, path="/")
    return {"message": "Logged out successfully"}


@router.get("/me", response_model=UserResponse)
def read_current_user(current_user: dict = Depends(get_current_user)):
    return current_user
