alter table public.user_profiles
add column if not exists assigned_sidebar_items text[];

comment on column public.user_profiles.assigned_sidebar_items is 'Sidebar items assigned by the principal for each login account.';
