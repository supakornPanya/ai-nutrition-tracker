export type UserRole = "admin" | "user";
export type ThemePreference = "system" | "light" | "dark";
export type FoodSource =
  | "photo_ai"
  | "text_ai"
  | "manual"
  | "quick_add"
  | "barcode"
  | "label_ai";
export type MealType = "Normal" | "Buffet";
export type AiProvider = "gemini" | "openai" | "anthropic";
export type EatenAtSource = "image_exif" | "upload_now" | "manual";

export interface FoodBreakdownItem {
  item: string;
  portion: string;
  kcal: number;
  protein_g: number;
  carb_g: number;
  fat_g: number;
}

export interface UserProfile {
  user_id: string;
  email: string;
  role: UserRole;
  daily_scan_count: number;
  last_scan_date: string | null;
  target_kcal: number;
  target_protein_g: number;
  target_carb_g: number;
  target_fat_g: number;
  buffet_default_kcal: number;
  buffet_default_protein: number;
  buffet_default_carb: number;
  buffet_default_fat: number;
  theme: ThemePreference;
  ai_provider?: AiProvider;
  ai_model?: string;
  created_at: string;
  updated_at: string;
}

export interface FoodLog {
  id: string;
  user_id: string;
  eaten_at: string;
  source: FoodSource;
  image_hash: string | null;
  image_path: string | null;
  meal_type: MealType;
  menu_name: string;
  kcal: number;
  protein_g: number;
  carb_g: number;
  fat_g: number;
  breakdown: FoodBreakdownItem[] | null;
  is_favorite: boolean;
  eaten_at_source?: EatenAtSource;
  ai_explanation?: string | null;
  note: string | null;
  created_at: string;
}

export interface BodyMetric {
  id: string;
  user_id: string;
  recorded_date: string;
  weight_kg: number;
  body_fat_pct: number | null;
  muscle_mass_kg: number | null;
  lean_mass_kg: number | null;
  note: string | null;
  created_at: string;
}

export interface QuotaReservationResult {
  allowed: boolean;
  role: UserRole;
  daily_scan_count: number;
  /** -1 indicates unlimited (admin) */
  remaining: number;
  global_exceeded?: boolean;
}

export type AdminAuditAction =
  | "role_change"
  | "quota_reset"
  | "cleanup_tokens";

export interface AdminAuditLog {
  id: string;
  admin_user_id: string;
  admin_email: string;
  action: AdminAuditAction;
  target_user_id: string | null;
  target_email: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
}
