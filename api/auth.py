import sqlite3
from typing import Optional
from fastapi import Depends, HTTPException, Request, status
from db import get_db
from services.session_service import get_user_by_session_id

SESSION_COOKIE_NAME = "session_id"


def get_current_user_optional(
    request: Request,
    db: sqlite3.Connection = Depends(get_db),
) -> Optional[dict]:
    # 1. Read from HttpOnly cookie
    session_id = request.cookies.get(SESSION_COOKIE_NAME)

    # 2. Fall back to Authorization header (Bearer or Session) for scripts / automated testing
    if not session_id:
        auth_header = request.headers.get("Authorization")
        if auth_header:
            parts = auth_header.split()
            if len(parts) == 2 and parts[0].lower() in ("bearer", "session"):
                session_id = parts[1]

    if not session_id:
        return None

    return get_user_by_session_id(db, session_id)


def get_current_user(
    current_user: Optional[dict] = Depends(get_current_user_optional),
) -> dict:
    if not current_user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
        )
    return current_user
