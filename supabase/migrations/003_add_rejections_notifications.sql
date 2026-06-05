alter table public.evaluations
  add column if not exists rejection_reason text,
  add column if not exists rejected_by uuid references public.user_profiles(id),
  add column if not exists rejected_at timestamptz;

create table if not exists public.notifications (
  id uuid primary key default extensions.uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  school_id uuid references public.schools(id) on delete cascade,
  evaluation_id uuid references public.evaluations(id) on delete cascade,
  type text not null default 'REJECTED',
  title text not null,
  body text not null,
  reason text,
  metadata jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.notifications enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'notifications'
      and policyname = 'Users can view their notifications'
  ) then
    execute 'create policy "Users can view their notifications" on public.notifications for select using (user_id = auth.uid())';
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'notifications'
      and policyname = 'Users can mark their notifications as read'
  ) then
    execute 'create policy "Users can mark their notifications as read" on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid())';
  end if;
end $$;