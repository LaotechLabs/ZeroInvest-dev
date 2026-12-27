-- Store owner_email on report_shares so shared report views always display the owner email without auth.users joins.
alter table public.report_shares
  add column if not exists owner_email text;
