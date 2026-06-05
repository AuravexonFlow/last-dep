-- Add hosted_from and hosted_to columns to evaluations
-- Run this in your Supabase SQL editor or via psql/supabase CLI

begin;

alter table public.evaluations
  add column if not exists hosted_from timestamptz null,
  add column if not exists hosted_to timestamptz null;

commit;
