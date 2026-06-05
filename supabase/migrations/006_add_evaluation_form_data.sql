-- Migration: Add structured form data and indicator code support to evaluations
-- This enables per-indicator custom forms and grading aligned with Process.pdf

BEGIN;

-- Add JSONB column for structured form inputs per indicator
ALTER TABLE public.evaluations
  ADD COLUMN IF NOT EXISTS form_data jsonb;

-- Add indicator code column (e.g. '1.2.1.1', '2.1.3') for fast lookups and report grouping
ALTER TABLE public.evaluations
  ADD COLUMN IF NOT EXISTS indicator_code text;

-- Add score column (1-6 scale computed from form_data via gradingEngine)
ALTER TABLE public.evaluations
  ADD COLUMN IF NOT EXISTS score integer;

-- Add completion column (submitter's self-assessed percentage 0-100)
ALTER TABLE public.evaluations
  ADD COLUMN IF NOT EXISTS completion integer;

-- Index for report queries that group/filter by indicator
CREATE INDEX IF NOT EXISTS idx_evaluations_indicator_code
  ON public.evaluations (indicator_code);

-- Index for finding structured evaluations quickly
CREATE INDEX IF NOT EXISTS idx_evaluations_form_data
  ON public.evaluations (form_data)
  WHERE form_data IS NOT NULL;

-- Composite index for school + indicator report queries
CREATE INDEX IF NOT EXISTS idx_evaluations_school_indicator
  ON public.evaluations (school_id, indicator_code)
  WHERE indicator_code IS NOT NULL;

COMMIT;
