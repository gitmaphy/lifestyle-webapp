-- Local development and E2E seed. LOCAL ONLY: `supabase db reset` loads it; it is never pushed
-- to staging or production. Placeholder names only (CLAUDE.md §10.6).
--
-- Every test account uses the test-only password  LocalOnly-Test1  (meets the password rules in
-- config.toml). It exists only in this local seed.
--
--   super@example.test      platform super admin (must set up MFA on first sign-in)
--   owner-a@example.test    owner of Club A
--   member-a@example.test   member of Club A
--   multi@example.test      staff at Club A and member at Club B (gets the club picker)
--   nobody@example.test     signed-in user with no club
--   paused@example.test     member of Paused Club (suspended)
--   ops@example.test        second super admin, used only by the companies E2E (own MFA factor)
--   e2e-owner@example.test  no club; the companies E2E adds them to the company it creates
--   e2e-member@example.test no club; the companies E2E adds them to the company it creates
--   e2e-coach@example.test  no club; the companies E2E adds them as a coach

-- Users ---------------------------------------------------------------------------------------
with seed_users (id, email) as (
  values
    ('10000000-0000-0000-0000-000000000001'::uuid, 'super@example.test'),
    ('10000000-0000-0000-0000-000000000002'::uuid, 'owner-a@example.test'),
    ('10000000-0000-0000-0000-000000000003'::uuid, 'member-a@example.test'),
    ('10000000-0000-0000-0000-000000000004'::uuid, 'multi@example.test'),
    ('10000000-0000-0000-0000-000000000005'::uuid, 'nobody@example.test'),
    ('10000000-0000-0000-0000-000000000006'::uuid, 'paused@example.test'),
    ('10000000-0000-0000-0000-000000000007'::uuid, 'ops@example.test'),
    ('10000000-0000-0000-0000-000000000008'::uuid, 'e2e-owner@example.test'),
    ('10000000-0000-0000-0000-000000000009'::uuid, 'e2e-member@example.test'),
    ('10000000-0000-0000-0000-000000000010'::uuid, 'e2e-coach@example.test')
)
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
)
select
  '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email,
  extensions.crypt('LocalOnly-Test1', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', '{}', now(), now(),
  '', '', '', ''
from seed_users;

insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select u.id::text, u.id, jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  'email', now(), now(), now()
from auth.users u
where u.email like '%@example.test';

-- Platform ------------------------------------------------------------------------------------
insert into public.platform_admins (user_id) values
  ('10000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-000000000007');

-- Companies -----------------------------------------------------------------------------------
insert into public.organizations (id, slug, name, status, max_users) values
  ('20000000-0000-0000-0000-00000000000a', 'club-a', 'Club A', 'active', 20),
  ('20000000-0000-0000-0000-00000000000b', 'club-b', 'Club B', 'active', null),
  ('20000000-0000-0000-0000-00000000000c', 'paused-club', 'Paused Club', 'suspended', 5);

insert into public.org_features (org_id, facility_type, enabled) values
  ('20000000-0000-0000-0000-00000000000a', 'tennis', true),
  ('20000000-0000-0000-0000-00000000000a', 'pickleball', true),
  ('20000000-0000-0000-0000-00000000000a', 'gym', false),
  ('20000000-0000-0000-0000-00000000000b', 'gym', true);

insert into public.org_members (org_id, user_id, role) values
  ('20000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000002', 'owner'),
  ('20000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000003', 'member'),
  ('20000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000004', 'staff'),
  ('20000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-000000000004', 'member'),
  ('20000000-0000-0000-0000-00000000000c', '10000000-0000-0000-0000-000000000006', 'member');
