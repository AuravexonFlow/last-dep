-- Create admin_user_audit table for recording admin actions
-- Run this migration against your Supabase/Postgres database.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS admin_user_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  performed_by uuid NOT NULL,
  target_user_id uuid NOT NULL,
  action text NOT NULL,
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_user_audit_performed_by ON admin_user_audit (performed_by);
CREATE INDEX IF NOT EXISTS idx_admin_user_audit_target_user ON admin_user_audit (target_user_id);
