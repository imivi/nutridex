export interface User {
  id: number;
  username: string;
  is_admin: number;
  created_at: string;
  modified_at: string;
}

export interface Food {
  id: number;
  description: string;
  calories_100g: number;
  carbs_100g: number;
  protein_100g: number;
  fats_100g: number;
  fiber_100g: number;
  created_at: string;
  modified_at: string;
  user_id: number | null;
  score?: number;
}

export interface NutrientBreakdown {
  calories: number;
  carbs: number;
  protein: number;
  fats: number;
  fiber: number;
}

export interface LoggedFoodItem {
  id?: number;
  day: string;
  food_id: number | null;
  description: string | null;
  raw_description?: string | null;
  grams: number;
  nutrients: NutrientBreakdown | null;
  suggestions?: Food[];
}

export interface DayLogResponse {
  day: string;
  raw_text: string;
  total_nutrients: NutrientBreakdown;
  items: LoggedFoodItem[];
}

export interface ParsedItemInput {
  food_id?: number | null;
  description?: string | null;
  grams: number;
}

export interface SyncPayload {
  day: string;
  raw_text: string;
  items: ParsedItemInput[];
}

export interface WeightRecord {
  id: number;
  day: string;
  weight_kg: number;
  created_at: string;
  user_id: number;
}

export interface TargetRecord {
  id?: number | null;
  user_id: number;
  calories?: number | null;
  protein?: number | null;
  carbs?: number | null;
  fats?: number | null;
  fiber?: number | null;
  created_at?: string | null;
  modified_at?: string | null;
}

export interface DailyNutrientStat {
  day: string;
  calories: number;
  carbs: number;
  protein: number;
  fats: number;
  fiber: number;
  has_log: boolean;
}



