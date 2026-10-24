import sqlite3
from typing import Optional
from schemas import FoodCreate


def list_foods(db: sqlite3.Connection, user_id: Optional[int] = None) -> list[dict]:
    cursor = db.cursor()
    if user_id is not None:
        cursor.execute(
            """
            SELECT id, description, calories_100g, carbs_100g, protein_100g, fats_100g, fiber_100g, created_at, modified_at, user_id
            FROM food
            WHERE user_id IS NULL OR user_id = ?
            ORDER BY description ASC
            """,
            (user_id,),
        )
    else:
        cursor.execute(
            """
            SELECT id, description, calories_100g, carbs_100g, protein_100g, fats_100g, fiber_100g, created_at, modified_at, user_id
            FROM food
            ORDER BY description ASC
            """
        )
    return [dict(row) for row in cursor.fetchall()]


def get_food_by_id(db: sqlite3.Connection, food_id: int) -> Optional[dict]:
    cursor = db.cursor()
    cursor.execute(
        """
        SELECT id, description, calories_100g, carbs_100g, protein_100g, fats_100g, fiber_100g, created_at, modified_at, user_id
        FROM food
        WHERE id = ?
        """,
        (food_id,),
    )
    row = cursor.fetchone()
    return dict(row) if row else None


def find_food_by_description(
    db: sqlite3.Connection, description: str, user_id: Optional[int] = None
) -> Optional[dict]:
    cursor = db.cursor()
    query = """
        SELECT id, description, calories_100g, carbs_100g, protein_100g, fats_100g, fiber_100g, created_at, modified_at, user_id
        FROM food
        WHERE LOWER(TRIM(description)) = LOWER(TRIM(?))
    """
    params = [description]
    if user_id is not None:
        query += " AND (user_id IS NULL OR user_id = ?)"
        params.append(user_id)
    query += " ORDER BY user_id DESC LIMIT 1"

    cursor.execute(query, tuple(params))
    row = cursor.fetchone()
    return dict(row) if row else None


def create_food(
    db: sqlite3.Connection, food_data: FoodCreate, user_id: Optional[int] = None
) -> dict:
    cursor = db.cursor()
    cursor.execute(
        """
        INSERT INTO food (description, calories_100g, carbs_100g, protein_100g, fats_100g, fiber_100g, user_id)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (
            food_data.description,
            food_data.calories_100g,
            food_data.carbs_100g,
            food_data.protein_100g,
            food_data.fats_100g,
            food_data.fiber_100g,
            user_id,
        ),
    )
    db.commit()
    return get_food_by_id(db, cursor.lastrowid)

