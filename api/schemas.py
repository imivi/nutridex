from typing import Optional
from pydantic import BaseModel, ConfigDict


class UserCreate(BaseModel):
    username: str
    password: str


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    is_admin: int = 0
    created_at: str
    modified_at: str


class FoodCreate(BaseModel):
    description: str
    calories_100g: float
    carbs_100g: float
    protein_100g: float
    fats_100g: float
    fiber_100g: float


class FoodUpdate(BaseModel):
    description: Optional[str] = None
    calories_100g: Optional[float] = None
    carbs_100g: Optional[float] = None
    protein_100g: Optional[float] = None
    fats_100g: Optional[float] = None
    fiber_100g: Optional[float] = None


class FoodResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    description: str
    calories_100g: float
    carbs_100g: float
    protein_100g: float
    fats_100g: float
    fiber_100g: float
    created_at: str
    modified_at: str
    user_id: Optional[int] = None


class ParsedFoodItemInput(BaseModel):
    food_id: Optional[int] = None
    description: Optional[str] = None
    grams: float


class LoggedFoodsDaySync(BaseModel):
    day: str
    raw_text: str
    items: list[ParsedFoodItemInput] = []


class NutrientBreakdown(BaseModel):
    calories: float
    carbs: float
    protein: float
    fats: float
    fiber: float


class LoggedFoodItemResponse(BaseModel):
    id: Optional[int] = None
    day: str
    food_id: Optional[int] = None
    description: Optional[str] = None
    grams: float
    nutrients: Optional[NutrientBreakdown] = None


class DayLogResponse(BaseModel):
    day: str
    raw_text: str
    total_nutrients: NutrientBreakdown
    items: list[LoggedFoodItemResponse]


class WeightCreate(BaseModel):
    day: str
    weight_kg: float


class WeightResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    day: str
    weight_kg: float
    created_at: str
    user_id: int


class TargetUpdate(BaseModel):
    calories: Optional[float] = None
    protein: Optional[float] = None
    carbs: Optional[float] = None
    fats: Optional[float] = None
    fiber: Optional[float] = None


class TargetResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Optional[int] = None
    user_id: int
    calories: Optional[float] = None
    protein: Optional[float] = None
    carbs: Optional[float] = None
    fats: Optional[float] = None
    fiber: Optional[float] = None
    created_at: Optional[str] = None
    modified_at: Optional[str] = None


