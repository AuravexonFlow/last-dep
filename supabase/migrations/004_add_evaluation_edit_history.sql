-- Store edit history for evaluations so admin approvals can show prior rejected versions.

ALTER TABLE IF EXISTS public.evaluations
  ADD COLUMN IF NOT EXISTS previous_snapshot jsonb,
  ADD COLUMN IF NOT EXISTS edited_by uuid REFERENCES public.user_profiles(id),
  ADD COLUMN IF NOT EXISTS edited_at timestamptz;
