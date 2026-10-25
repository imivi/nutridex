from fastapi import APIRouter, Depends, HTTPException, status
import sqlite3
from db import get_db
from schemas import WeightCreate, WeightResponse
from services.weight_service import (
    list_all_weights,
    list_weights_for_day,
    log_weight,
    delete_weight,
    get_weight_by_id,
)
from auth import get_current_user

router = APIRouter(prefix="/weights", tags=["Weight"])


@router.get("", response_model=list[WeightResponse])
def get_all_weights(
    db: sqlite3.Connection = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    return list_all_weights(db, current_user["id"])


@router.get("/{day}", response_model=list[WeightResponse])
def get_weights_for_day(
    day: str,
    db: sqlite3.Connection = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    return list_weights_for_day(db, current_user["id"], day)


@router.post("", response_model=WeightResponse, status_code=status.HTTP_201_CREATED)
def record_weight(
    payload: WeightCreate,
    db: sqlite3.Connection = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    return log_weight(db, current_user["id"], payload)


@router.delete("/{weight_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_weight(
    weight_id: int,
    db: sqlite3.Connection = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    existing = get_weight_by_id(db, weight_id)
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Weight record not found",
        )
    if existing["user_id"] != current_user["id"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only delete your own weight entries",
        )
    delete_weight(db, weight_id, current_user["id"])

