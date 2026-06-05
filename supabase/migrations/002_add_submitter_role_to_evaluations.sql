-- Adds a denormalized submitter_role column to evaluations and backfills from known seeded admin ids
BEGIN;

ALTER TABLE public.evaluations
  ADD COLUMN IF NOT EXISTS submitter_role text;

-- Backfill known seeded admin ids -> roles
UPDATE public.evaluations
SET submitter_role = CASE submitter_id
  WHEN '1fdf3eeb-0e8b-498f-8014-6a60aa570e31' THEN 'PRINCIPAL'
  WHEN 'e407b33e-b8b5-42d6-8397-d6350ad2fb2c' THEN 'VP_ACADEMIC'
  WHEN '650b7766-44ca-4ba0-8b80-334c019a63e0' THEN 'VP_ADMIN'
  WHEN '979b324f-d2ce-4104-a9d2-cb506cf91b08' THEN 'LEAD_PERSPECTIVE_01'
  WHEN 'c086de2c-870b-4607-8eeb-cb022eeb1acc' THEN 'LEAD_PERSPECTIVE_02'
  WHEN '2120893a-6097-40a0-b55e-1bdd2fdd4891' THEN 'LEAD_PERSPECTIVE_03'
  WHEN '0f74c544-6df1-40c6-8d73-4bc48b0fcf12' THEN 'LEAD_PERSPECTIVE_04'
  WHEN '2097bbd6-d5c6-4a93-a927-d2d70848d524' THEN 'LEAD_PERSPECTIVE_05'
  WHEN '69e25341-a2f8-489f-945c-637f6ffed757' THEN 'LEAD_PERSPECTIVE_06'
  WHEN 'aaa49d42-88da-43b7-9b7f-f3408b62e836' THEN 'LEAD_PERSPECTIVE_07'
  WHEN 'bc7b8a33-da49-4dbb-ad04-46f111151fbb' THEN 'LEAD_PERSPECTIVE_08'
  ELSE submitter_role
END
WHERE submitter_role IS NULL;

COMMIT;
