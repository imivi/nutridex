import sqlite3
from typing import Optional
import bcrypt


def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def check_password(password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(password.encode("utf-8"), hashed_password.encode("utf-8"))


def get_user_by_username(db: sqlite3.Connection, username: str) -> Optional[dict]:
    cursor = db.cursor()
    cursor.execute(
        "SELECT id, username, password_hash, is_admin, created_at, modified_at FROM user WHERE username = ?",
        (username,),
    )
    row = cursor.fetchone()
    if not row:
        return None
    return dict(row)


def get_user_by_id(db: sqlite3.Connection, user_id: int) -> Optional[dict]:
    cursor = db.cursor()
    cursor.execute(
        "SELECT id, username, password_hash, is_admin, created_at, modified_at FROM user WHERE id = ?",
        (user_id,),
    )
    row = cursor.fetchone()
    if not row:
        return None
    return dict(row)


def create_user(
    db: sqlite3.Connection, username: str, password: str, is_admin: int = 0
) -> dict:
    password_hash = hash_password(password)
    cursor = db.cursor()
    cursor.execute(
        "INSERT INTO user (username, password_hash, is_admin) VALUES (?, ?, ?)",
        (username, password_hash, is_admin),
    )
    db.commit()
    user_id = cursor.lastrowid
    return get_user_by_id(db, user_id)


def verify_user_credentials(
    db: sqlite3.Connection, username: str, password: str
) -> Optional[dict]:
    user = get_user_by_username(db, username)
    if not user:
        return None
    if not check_password(password, user["password_hash"]):
        return None
    return user

