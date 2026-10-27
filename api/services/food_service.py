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


def search_fuzzy_foods(
    db: sqlite3.Connection,
    query: str,
    user_id: Optional[int] = None,
    limit: int = 5,
    score_cutoff: float = 40.0,
) -> list[dict]:
    clean = query.strip()
    if not clean:
        return []

    clean_lower = clean.lower()
    cursor = db.cursor()

    # 1. Fast exact or case-insensitive match
    cursor.execute(
        """
        SELECT id, description, calories_100g, carbs_100g, protein_100g, fats_100g, fiber_100g, created_at, modified_at, user_id
        FROM food
        WHERE LOWER(TRIM(description)) = ?
        AND (user_id IS NULL OR user_id = ?)
        ORDER BY user_id DESC LIMIT 1
        """,
        (clean_lower, user_id),
    )
    exact_row = cursor.fetchone()

    candidates: dict[int, dict] = {}
    if exact_row:
        candidates[exact_row["id"]] = dict(exact_row)

    # 2. Fast candidate retrieval via FTS5 trigram index (designed for large databases)
    if len(clean) >= 3:
        try:
            safe_phrase = '"' + clean.replace('"', '""') + '"'
            cursor.execute(
                """
                SELECT f.id, f.description, f.calories_100g, f.carbs_100g, f.protein_100g, f.fats_100g, f.fiber_100g, f.created_at, f.modified_at, f.user_id
                FROM food_fts fts
                JOIN food f ON fts.rowid = f.id
                WHERE food_fts MATCH ? AND (f.user_id IS NULL OR f.user_id = ?)
                LIMIT 50
                """,
                (safe_phrase, user_id),
            )
            for r in cursor.fetchall():
                candidates[r["id"]] = dict(r)

            words = [w for w in clean.split() if len(w) >= 3]
            if len(words) > 1:
                word_query = " OR ".join(['"' + w.replace('"', '""') + '"' for w in words])
                cursor.execute(
                    """
                    SELECT f.id, f.description, f.calories_100g, f.carbs_100g, f.protein_100g, f.fats_100g, f.fiber_100g, f.created_at, f.modified_at, f.user_id
                    FROM food_fts fts
                    JOIN food f ON fts.rowid = f.id
                    WHERE food_fts MATCH ? AND (f.user_id IS NULL OR f.user_id = ?)
                    LIMIT 50
                    """,
                    (word_query, user_id),
                )
                for r in cursor.fetchall():
                    candidates[r["id"]] = dict(r)
        except Exception:
            pass

    # 3. Prefix & substring search using LIKE (indexed / fast)
    cursor.execute(
        """
        SELECT id, description, calories_100g, carbs_100g, protein_100g, fats_100g, fiber_100g, created_at, modified_at, user_id
        FROM food
        WHERE (description LIKE ? OR description LIKE ?)
        AND (user_id IS NULL OR user_id = ?)
        LIMIT 50
        """,
        (f"{clean}%", f"% {clean}%", user_id),
    )
    for r in cursor.fetchall():
        candidates[r["id"]] = dict(r)

    # 4. Fallback for short tokens or typo candidates
    if len(candidates) < limit and len(clean) >= 2:
        cursor.execute(
            """
            SELECT id, description, calories_100g, carbs_100g, protein_100g, fats_100g, fiber_100g, created_at, modified_at, user_id
            FROM food
            WHERE description LIKE ?
            AND (user_id IS NULL OR user_id = ?)
            LIMIT 50
            """,
            (f"%{clean[:2]}%", user_id),
        )
        for r in cursor.fetchall():
            candidates[r["id"]] = dict(r)

    # 5. If candidates are still empty, fallback to list_foods
    if not candidates:
        all_candidates = list_foods(db, user_id=user_id)
        candidates = {c["id"]: c for c in all_candidates}

    if not candidates:
        return []

    # 6. Score candidate foods using RapidFuzz
    scored = []
    for cand in candidates.values():
        desc = cand["description"]
        desc_lower = desc.lower()

        if desc_lower == clean_lower:
            score = 100.0
        else:
            w_ratio = fuzz.WRatio(clean_lower, desc_lower)
            token_sort = fuzz.token_sort_ratio(clean_lower, desc_lower)
            score = max(w_ratio, token_sort)

            # Boost prefix matches
            if desc_lower.startswith(clean_lower):
                score = max(score, 92.0)
            elif any(w.startswith(clean_lower) for w in desc_lower.split()):
                score = max(score, 88.0)

        if score >= score_cutoff:
            cand_dict = dict(cand)
            cand_dict["score"] = round(float(score), 1)
            scored.append((score, 1 if cand["user_id"] is not None else 0, -len(desc), cand_dict))

    scored.sort(key=lambda x: (x[0], x[1], x[2]), reverse=True)
    return [item[3] for item in scored[:limit]]


AUTO_MATCH_SCORE_CUTOFF = 75.0


def fuzzy_find_food(
    db: sqlite3.Connection,
    description: str,
    user_id: Optional[int] = None,
    score_cutoff: float = AUTO_MATCH_SCORE_CUTOFF,
) -> Optional[dict]:
    matches = search_fuzzy_foods(
        db, description, user_id=user_id, limit=1, score_cutoff=score_cutoff
    )
    return matches[0] if matches else None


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

