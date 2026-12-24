-- Administrator membership is provisioned through trusted SQL only.
alter table public.admin_users enable row level security;
drop policy if exists admin_users_insert_admin on public.admin_users;
drop policy if exists admin_users_delete_admin on public.admin_users;
drop policy if exists admin_users_select_admin on public.admin_users;
revoke all on table public.admin_users from public, anon, authenticated;

-- All existing admin RLS policies and RPCs use this predicate. Match both the
-- authenticated principal and the session, even before a signed token expires.
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.admin_users as membership
    join auth.users as account on account.id = membership.user_id
    join auth.sessions as session on session.user_id = account.id
    where membership.user_id = auth.uid()
      and session.id = nullif(auth.jwt() ->> 'session_id', '')::uuid
      and (session.not_after is null or session.not_after > now())
      and account.deleted_at is null
      and (account.banned_until is null or account.banned_until <= now())
      and (
        auth.jwt() ->> 'aal' = 'aal2'
        or not exists (
          select 1 from auth.mfa_factors as factor
          where factor.user_id = membership.user_id
            and factor.factor_type = 'totp' and factor.status = 'verified'
        )
      )
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
