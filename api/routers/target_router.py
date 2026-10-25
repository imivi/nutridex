from fastapi import APIRouter, Depends
import sqlite3
from db import get_db
from schemas import TargetUpdate, TargetResponse
from services.target_service import get_target_by_user_id, save_target
from auth import get_current_user

router = APIRouter(prefix="/targets", tags=["Targets"])


@router.get("", response_model=TargetResponse)
def get_user_target(
    db: sqlite3.Connection = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    target = get_target_by_user_id(db, current_user["id"])
    if not target:
        # Return empty target structure for the user
        return {
            "id": None,
            "user_id": current_user["id"],
            "calories": None,
            "protein": None,
            "carbs": None,
            "fats": None,
            "fiber": None,
            "created_at": None,
            "modified_at": None,
        }
    return target


@router.put("", response_model=TargetResponse)
def update_user_target(
    payload: TargetUpdate,
    db: sqlite3.Connection = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    return save_target(db, current_user["id"], payload)

