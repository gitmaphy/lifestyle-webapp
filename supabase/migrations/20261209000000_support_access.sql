-- ISS-014: the super admin may read a company's people and data only during a logged support
-- visit (CLAUDE.md §2.1 "every support view is written to audit_log, no silent impersonation").
--
-- A support visit starts with public.log_support_view(org_id) and lasts 30 minutes from the last
-- logged view. Platform-level records the super admin manages (organizations, org_features,
-- org_members, audit_log) stay readable without a visit; anything describing the company's
-- people or activity (profiles today; members, bookings, payments later) uses
-- public.has_support_access(org_id) instead of public.is_super_admin() in its read policy.

------------------------------------------------------------------------------------------------
-- Helper
------------------------------------------------------------------------------------------------
create function public.has_support_access(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_super_admin()
     and exists (
       select 1
       from public.audit_log a
       where a.org_id = p_org_id
         and a.action = 'support_view'
         and a.actor_id = auth.uid()
         and a.created_at > now() - interval '30 minutes'
     );
$$;

revoke all on function public.has_support_access(uuid) from public, anon;
grant execute on function public.has_support_access(uuid) to authenticated;

-- Speeds up the lookup above (per company, per admin, newest first).
create index audit_log_support_view_idx on public.audit_log (org_id, actor_id, created_at desc)
  where action = 'support_view';

-- log_support_view skips repeat calls within 5 minutes, so a console that calls it on each
-- support page keeps the visit open (a new row at most every 5 minutes) and it lapses
-- 30 minutes after the admin stops.

------------------------------------------------------------------------------------------------
-- profiles: replace the blanket super admin read/update with support-visit access.
-- The super admin still reads and edits their own profile through the "own row" rules.
------------------------------------------------------------------------------------------------
drop policy profiles_select on public.profiles;
drop policy profiles_update_super_admin on public.profiles;

create policy profiles_select on public.profiles for select to authenticated
  using (
    id = auth.uid()
    or exists (
      select 1
      from public.org_members target
      where target.user_id = profiles.id
        and (
          (target.status = 'active'
            and public.has_org_role(target.org_id, array['owner', 'admin', 'staff']::public.org_role[]))
          or public.has_support_access(target.org_id)
        )
    )
  );

-- Support is read-only (CLAUDE.md §2.1; write impersonation is ISS-005 [Confirm]). Profile
-- changes for other users will go through audited server code when that is decided.
