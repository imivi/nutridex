import sqlite3
from typing import Optional
from datetime import datetime, timedelta
from schemas import (
    DailyNutrientStat,
    DayLogResponse,
    FoodResponse,
    LoggedFoodItemResponse,
    NutrientBreakdown,
    ParsedFoodItemInput,
)
from services.food_service import (
    fuzzy_find_food,
    get_food_by_id,
    search_fuzzy_foods,
)


def get_raw_logged_foods(
    db: sqlite3.Connection, user_id: int, day: str
) -> Optional[dict]:
    cursor = db.cursor()
    cursor.execute(
        """
        SELECT id, day, raw_text, created_at, modified_at, user_id
        FROM logged_foods
        WHERE user_id = ? AND day = ?
        """,
        (user_id, day),
    )
    row = cursor.fetchone()
    return dict(row) if row else None


def get_day_summary(db: sqlite3.Connection, user_id: int, day: str) -> DayLogResponse:
    raw_entry = get_raw_logged_foods(db, user_id, day)
    raw_text = raw_entry["raw_text"] if raw_entry else ""

    cursor = db.cursor()
    cursor.execute(
        """
        SELECT lf.id, lf.day, lf.food_id, lf.raw_description, lf.grams, lf.user_id,
               f.description, f.calories_100g, f.carbs_100g, f.protein_100g, f.fats_100g, f.fiber_100g
        FROM logged_food lf
        LEFT JOIN food f ON lf.food_id = f.id
        WHERE lf.user_id = ? AND lf.day = ?
        ORDER BY lf.id ASC
        """,
        (user_id, day),
    )
    rows = cursor.fetchall()

    items: list[LoggedFoodItemResponse] = []
    total_cal = 0.0
    total_carbs = 0.0
    total_protein = 0.0
    total_fats = 0.0
    total_fiber = 0.0

    for r in rows:
        grams = float(r["grams"])
        nutrients = None
        if r["calories_100g"] is not None:
            factor = grams / 100.0
            cal = round(float(r["calories_100g"]) * factor, 2)
            carbs = round(float(r["carbs_100g"]) * factor, 2)
            prot = round(float(r["protein_100g"]) * factor, 2)
            fats = round(float(r["fats_100g"]) * factor, 2)
            fib = round(float(r["fiber_100g"]) * factor, 2)

            nutrients = NutrientBreakdown(
                calories=cal, carbs=carbs, protein=prot, fats=fats, fiber=fib
            )
            total_cal += cal
            total_carbs += carbs
            total_protein += prot
            total_fats += fats
            total_fiber += fib

        display_desc = r["description"] or r["raw_description"]

        # Server-side fuzzy matching suggestions: provide alternative options
        suggestions: list[FoodResponse] = []
        raw_desc = (r["raw_description"] or "").strip()
        if raw_desc:
            matches = search_fuzzy_foods(db, raw_desc, user_id=user_id, limit=4)
            # If item is matched to food_id, return the other alternatives; if unmatched, return all matches
            suggestions = [
                FoodResponse(**m) for m in matches if m["id"] != r["food_id"]
            ]

        items.append(
            LoggedFoodItemResponse(
                id=r["id"],
                day=r["day"],
                food_id=r["food_id"],
                description=display_desc,
                raw_description=r["raw_description"],
                grams=grams,
                nutrients=nutrients,
                suggestions=suggestions,
            )
        )

    return DayLogResponse(
        day=day,
        raw_text=raw_text,
        total_nutrients=NutrientBreakdown(
            calories=round(total_cal, 2),
            carbs=round(total_carbs, 2),
            protein=round(total_protein, 2),
            fats=round(total_fats, 2),
            fiber=round(total_fiber, 2),
        ),
        items=items,
    )


def sync_day_logged_foods(
    db: sqlite3.Connection,
    user_id: int,
    day: str,
    raw_text: str,
    items: list[ParsedFoodItemInput],
) -> DayLogResponse:
    cursor = db.cursor()

    try:
        # 1. Upsert raw text in logged_foods
        cursor.execute(
            """
            INSERT INTO logged_foods (day, raw_text, user_id, modified_at)
            VALUES (?, ?, ?, datetime('now'))
            ON CONFLICT(user_id, day) DO UPDATE SET
                raw_text = excluded.raw_text,
                modified_at = datetime('now')
            """,
            (day, raw_text, user_id),
        )

        # 2. Delete all existing logged_food entries for this day and user
        cursor.execute(
            "DELETE FROM logged_food WHERE user_id = ? AND day = ?",
            (user_id, day),
        )

        # 3. Insert new parsed entries in transaction
        for item in items:
            food_id = item.food_id
            raw_desc = (item.description or "").strip()

            if food_id is None and raw_desc:
                # Server-side fuzzy matching automatically selects the first (best) match
                matched = fuzzy_find_food(db, raw_desc, user_id=user_id)
                if matched:
                    food_id = matched["id"]

            cursor.execute(
                """
                INSERT INTO logged_food (day, food_id, raw_description, grams, user_id)
                VALUES (?, ?, ?, ?, ?)
                """,
                (day, food_id, raw_desc or None, item.grams, user_id),
            )

        db.commit()
    except Exception:
        db.rollback()
        raise

    return get_day_summary(db, user_id, day)


def get_daily_stats_range(
    db: sqlite3.Connection, user_id: int, start_day: str, end_day: str
) -> list[DailyNutrientStat]:
    cursor = db.cursor()
    cursor.execute(
        """
        SELECT lf.day,
               ROUND(COALESCE(SUM(f.calories_100g * (lf.grams / 100.0)), 0), 1) as calories,
               ROUND(COALESCE(SUM(f.carbs_100g * (lf.grams / 100.0)), 0), 1) as carbs,
               ROUND(COALESCE(SUM(f.protein_100g * (lf.grams / 100.0)), 0), 1) as protein,
               ROUND(COALESCE(SUM(f.fats_100g * (lf.grams / 100.0)), 0), 1) as fats,
               ROUND(COALESCE(SUM(f.fiber_100g * (lf.grams / 100.0)), 0), 1) as fiber
        FROM logged_food lf
        LEFT JOIN food f ON lf.food_id = f.id
        WHERE lf.user_id = ? AND lf.day >= ? AND lf.day <= ?
        GROUP BY lf.day
        ORDER BY lf.day ASC
        """,
        (user_id, start_day, end_day),
    )
    rows = cursor.fetchall()
    results_by_day = {r["day"]: dict(r) for r in rows}

    try:
        start_date = datetime.strptime(start_day, "%Y-%m-%d").date()
        end_date = datetime.strptime(end_day, "%Y-%m-%d").date()
    except ValueError:
        return []

    stats: list[DailyNutrientStat] = []
    current = start_date
    while current <= end_date:
        d_str = current.strftime("%Y-%m-%d")
        r = results_by_day.get(d_str)
        if r:
            stats.append(
                DailyNutrientStat(
                    day=d_str,
                    calories=float(r["calories"]),
                    carbs=float(r["carbs"]),
                    protein=float(r["protein"]),
                    fats=float(r["fats"]),
                    fiber=float(r["fiber"]),
                    has_log=True,
                )
            )
        else:
            stats.append(
                DailyNutrientStat(
                    day=d_str,
                    calories=0.0,
                    carbs=0.0,
                    protein=0.0,
                    fats=0.0,
                    fiber=0.0,
                    has_log=False,
                )
            )
        current += timedelta(days=1)

    return stats


