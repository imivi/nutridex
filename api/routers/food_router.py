from fastapi import APIRouter, Depends, HTTPException, status
import sqlite3
from typing import Optional
from db import get_db
from schemas import FoodCreate, FoodUpdate, FoodResponse
from services.food_service import list_foods, create_food, get_food_by_id, update_food
from auth import get_current_user

router = APIRouter(prefix="/foods", tags=["Foods"])


@router.get("", response_model=list[FoodResponse])
def get_all_foods(
    db: sqlite3.Connection = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    return list_foods(db, user_id=current_user["id"])


@router.post("", response_model=FoodResponse, status_code=status.HTTP_201_CREATED)
def add_custom_food(
    food_data: FoodCreate,
    db: sqlite3.Connection = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    return create_food(db, food_data, user_id=current_user["id"])


@router.get("/{food_id}", response_model=FoodResponse)
def get_food(
    food_id: int,
    db: sqlite3.Connection = Depends(get_db),
    _: dict = Depends(get_current_user),
):
    food = get_food_by_id(db, food_id)
    if not food:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Food not found",
        )
    return food


@router.put("/{food_id}", response_model=FoodResponse)
@router.patch("/{food_id}", response_model=FoodResponse)
def update_existing_food(
    food_id: int,
    food_data: FoodUpdate,
    db: sqlite3.Connection = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    existing = get_food_by_id(db, food_id)
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Food not found",
        )

    # If it's a custom food, ensure user owns it
    if existing["user_id"] is not None and existing["user_id"] != current_user["id"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only update foods you created",
        )

    updated = update_food(db, food_id, food_data, user_id=current_user["id"])
    return updated

