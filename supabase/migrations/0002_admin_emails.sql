-- Persist dynamic admin emails in platform_settings with divyam096@gmail.com as sole default admin.
alter table public.platform_settings
  add column if not exists admin_emails text[] not null default array['divyam096@gmail.com'];

update public.platform_settings
set admin_emails = array['divyam096@gmail.com']
where id = 1;

create or replace function public.is_zeroinvest_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    lower(coalesce(auth.jwt() ->> 'email', '')) = 'divyam096@gmail.com'
    or exists (
      select 1
      from public.platform_settings ps
      where lower(coalesce(auth.jwt() ->> 'email', '')) = any(ps.admin_emails)
    );
$$;
