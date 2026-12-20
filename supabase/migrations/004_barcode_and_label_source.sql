-- =============================================================================
-- MacroLens — Migration 004: Barcode & Nutrition Label AI Sources
-- =============================================================================

ALTER TABLE public.food_logs
  DROP CONSTRAINT IF EXISTS food_logs_source_check;

ALTER TABLE public.food_logs
  ADD CONSTRAINT food_logs_source_check
  CHECK (source IN ('photo_ai', 'text_ai', 'manual', 'quick_add', 'barcode', 'label_ai'));

NOTIFY pgrst, 'reload schema';
