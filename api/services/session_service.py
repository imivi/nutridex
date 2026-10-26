import secrets
import sqlite3
from datetime import datetime, timedelta, timezone
from typing import Optional

SESSION_LIFETIME_DAYS = 30


def create_session(
    db: sqlite3.Connection, user_id: int, duration_days: int = SESSION_LIFETIME_DAYS
) -> str:
    session_id = secrets.token_urlsafe(32)
    expires_at = (
        datetime.now(timezone.utc) + timedelta(days=duration_days)
    ).strftime("%Y-%m-%d %H:%M:%S")

    cursor = db.cursor()
    cursor.execute(
        "INSERT INTO session (id, user_id, expires_at) VALUES (?, ?, ?)",
        (session_id, user_id, expires_at),
    )
    db.commit()
    return session_id


def get_user_by_session_id(db: sqlite3.Connection, session_id: str) -> Optional[dict]:
    cursor = db.cursor()
    cursor.execute(
        """
        SELECT u.id, u.username, u.is_admin, u.created_at, u.modified_at
        FROM session s
        JOIN user u ON s.user_id = u.id
        WHERE s.id = ? AND s.expires_at > datetime('now')
        """,
        (session_id,),
    )
    row = cursor.fetchone()
    if not row:
        return None
    return dict(row)


def delete_session(db: sqlite3.Connection, session_id: str) -> None:
    cursor = db.cursor()
    cursor.execute("DELETE FROM session WHERE id = ?", (session_id,))
    db.commit()


def delete_user_sessions(db: sqlite3.Connection, user_id: int) -> None:
    cursor = db.cursor()
    cursor.execute("DELETE FROM session WHERE user_id = ?", (user_id,))
    db.commit()


def cleanup_expired_sessions(db: sqlite3.Connection) -> None:
    cursor = db.cursor()
    cursor.execute("DELETE FROM session WHERE expires_at <= datetime('now')")
    db.commit()

