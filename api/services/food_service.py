import sqlite3
from typing import Optional
from rapidfuzz import process, fuzz
from schemas import FoodCreate, FoodUpdate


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


def fuzzy_find_food(
    db: sqlite3.Connection,
    description: str,
    user_id: Optional[int] = None,
    score_cutoff: float = 75.0,
) -> Optional[dict]:
    clean_query = description.strip()
    if not clean_query:
        return None

    # 1. Fast exact or case-insensitive match
    exact = find_food_by_description(db, clean_query, user_id)
    if exact:
        return exact

    # 2. Get available candidates for this user
    candidates = list_foods(db, user_id=user_id)
    if not candidates:
        return None

    desc_map: dict[str, dict] = {f["description"].lower(): f for f in candidates}

    # 3. Fuzzy match against food descriptions using token_sort_ratio
    match = process.extractOne(
        clean_query.lower(),
        list(desc_map.keys()),
        scorer=fuzz.token_sort_ratio,
        score_cutoff=score_cutoff,
    )

    if match:
        best_desc, _score, _index = match
        return desc_map[best_desc]

    return None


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


def update_food(
    db: sqlite3.Connection,
    food_id: int,
    food_data: FoodUpdate,
    user_id: Optional[int] = None,
) -> Optional[dict]:
    existing = get_food_by_id(db, food_id)
    if not existing:
        return None

    # Check permission: custom food must match user_id
    if existing["user_id"] is not None and user_id is not None and existing["user_id"] != user_id:
        return None

    fields: list[str] = []
    values: list = []

    update_dict = food_data.model_dump(exclude_unset=True)
    for key, val in update_dict.items():
        if val is not None:
            fields.append(f"{key} = ?")
            values.append(val)

    if not fields:
        return existing

    fields.append("modified_at = datetime('now')")
    values.append(food_id)

    query = f"UPDATE food SET {', '.join(fields)} WHERE id = ?"
    cursor = db.cursor()
    cursor.execute(query, tuple(values))
    db.commit()

    return get_food_by_id(db, food_id)

