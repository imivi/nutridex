import sqlite3
from typing import Optional
from schemas import WeightCreate


def list_all_weights(
    db: sqlite3.Connection, user_id: int
) -> list[dict]:
    cursor = db.cursor()
    cursor.execute(
        """
        SELECT id, day, weight_kg, created_at, user_id
        FROM weight
        WHERE user_id = ?
        ORDER BY day DESC, created_at DESC, id DESC
        """,
        (user_id,),
    )
    return [dict(row) for row in cursor.fetchall()]


def list_weights_for_day(
    db: sqlite3.Connection, user_id: int, day: str
) -> list[dict]:
    cursor = db.cursor()
    cursor.execute(
        """
        SELECT id, day, weight_kg, created_at, user_id
        FROM weight
        WHERE user_id = ? AND day = ?
        ORDER BY created_at ASC, id ASC
        """,
        (user_id, day),
    )
    return [dict(row) for row in cursor.fetchall()]


def get_weight_by_id(db: sqlite3.Connection, weight_id: int) -> Optional[dict]:
    cursor = db.cursor()
    cursor.execute(
        """
        SELECT id, day, weight_kg, created_at, user_id
        FROM weight
        WHERE id = ?
        """,
        (weight_id,),
    )
    row = cursor.fetchone()
    return dict(row) if row else None


def log_weight(
    db: sqlite3.Connection, user_id: int, weight_data: WeightCreate
) -> dict:
    cursor = db.cursor()
    cursor.execute(
        """
        INSERT INTO weight (day, weight_kg, user_id)
        VALUES (?, ?, ?)
        """,
        (weight_data.day, weight_data.weight_kg, user_id),
    )
    db.commit()
    return get_weight_by_id(db, cursor.lastrowid)


def delete_weight(
    db: sqlite3.Connection, weight_id: int, user_id: int
) -> bool:
    cursor = db.cursor()
    cursor.execute(
        "DELETE FROM weight WHERE id = ? AND user_id = ?",
        (weight_id, user_id),
    )
    db.commit()
    return cursor.rowcount > 0

