import sqlite3
from typing import Optional
from schemas import TargetUpdate


def get_target_by_user_id(db: sqlite3.Connection, user_id: int) -> Optional[dict]:
    cursor = db.cursor()
    cursor.execute(
        """
        SELECT id, user_id, calories, protein, carbs, fats, fiber, created_at, modified_at
        FROM target
        WHERE user_id = ?
        """,
        (user_id,),
    )
    row = cursor.fetchone()
    return dict(row) if row else None


def save_target(db: sqlite3.Connection, user_id: int, data: TargetUpdate) -> dict:
    cursor = db.cursor()
    cursor.execute("SELECT id FROM target WHERE user_id = ?", (user_id,))
    existing = cursor.fetchone()

    if existing:
        cursor.execute(
            """
            UPDATE target
            SET calories = ?, protein = ?, carbs = ?, fats = ?, fiber = ?, modified_at = datetime('now')
            WHERE user_id = ?
            """,
            (data.calories, data.protein, data.carbs, data.fats, data.fiber, user_id),
        )
    else:
        cursor.execute(
            """
            INSERT INTO target (user_id, calories, protein, carbs, fats, fiber)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (user_id, data.calories, data.protein, data.carbs, data.fats, data.fiber),
        )

    db.commit()
    target = get_target_by_user_id(db, user_id)
    return target if target else {}

