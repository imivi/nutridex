from fastapi import APIRouter, Depends
import sqlite3
from db import get_db
from schemas import DailyNutrientStat, DayLogResponse, LoggedFoodsDaySync
from services.logged_food_service import (
    get_daily_stats_range,
    get_day_summary,
    sync_day_logged_foods,
)
from auth import get_current_user

router = APIRouter(prefix="/logs", tags=["Logged Foods"])


@router.get("/stats", response_model=list[DailyNutrientStat])
def get_logged_food_stats(
    start_day: str,
    end_day: str,
    db: sqlite3.Connection = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    return get_daily_stats_range(
        db=db,
        user_id=current_user["id"],
        start_day=start_day,
        end_day=end_day,
    )


@router.get("/{day}", response_model=DayLogResponse)
def get_logged_foods_for_day(
    day: str,
    db: sqlite3.Connection = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    return get_day_summary(db, current_user["id"], day)


@router.put("/sync", response_model=DayLogResponse)
def sync_logged_foods(
    payload: LoggedFoodsDaySync,
    db: sqlite3.Connection = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    return sync_day_logged_foods(
        db=db,
        user_id=current_user["id"],
        day=payload.day,
        raw_text=payload.raw_text,
        items=payload.items,
    )

