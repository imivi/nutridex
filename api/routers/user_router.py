from fastapi import APIRouter, Depends, HTTPException, status
import sqlite3
from db import get_db
from schemas import UserCreate, UserResponse
from services.user_service import create_user, get_user_by_username
from auth import get_current_user

router = APIRouter(prefix="/users", tags=["Users"])


@router.post("", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register_user(user_data: UserCreate, db: sqlite3.Connection = Depends(get_db)):
    existing = get_user_by_username(db, user_data.username)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username already registered",
        )
    return create_user(db, user_data.username, user_data.password)


@router.get("/me", response_model=UserResponse)
def read_current_user(current_user: dict = Depends(get_current_user)):
    return current_user

