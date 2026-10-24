from fastapi import APIRouter, Depends, HTTPException, status
import sqlite3
from typing import Optional
from db import get_db
from schemas import FoodCreate, FoodResponse
from services.food_service import list_foods, create_food, get_food_by_id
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

