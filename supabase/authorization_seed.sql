-- Ginthota SQS authorization seed and constraints
-- Run in Supabase SQL editor or psql after reviewing table/column names.

begin;

-- Roles seed
insert into public.roles (name)
values
  ('PRINCIPAL'),
  ('VP_ACADEMIC'),
  ('VP_ADMIN'),
  ('LEAD_PERSPECTIVE_01'),
  ('LEAD_PERSPECTIVE_02'),
  ('LEAD_PERSPECTIVE_03'),
  ('LEAD_PERSPECTIVE_04'),
  ('LEAD_PERSPECTIVE_05'),
  ('LEAD_PERSPECTIVE_06'),
  ('LEAD_PERSPECTIVE_07'),
  ('LEAD_PERSPECTIVE_08')
on conflict (name) do nothing;

-- Evaluation status flow constraint
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'evaluations'
      and column_name = 'status'
  ) then
    begin
      execute 'alter table public.evaluations add constraint evaluations_status_check check (status in (''PENDING'', ''VP_APPROVED'', ''FINALIZED''))';
    exception
      when duplicate_object then null;
    end;
  end if;
end $$;

-- evaluator_id should reference user_profiles.id
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'evaluations'
      and column_name = 'evaluator_id'
  ) then
    begin
      execute 'alter table public.evaluations add constraint evaluations_evaluator_id_fkey foreign key (evaluator_id) references public.user_profiles(id) on update cascade on delete set null';
    exception
      when duplicate_object then null;
    end;
  end if;
end $$;


commit;
