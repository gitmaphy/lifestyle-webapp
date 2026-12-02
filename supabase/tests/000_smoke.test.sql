-- Session 001 smoke test: proves the pgTAP harness runs and btree_gist is usable
-- for the booking exclusion constraint pattern (ADR-002).
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

select has_extension('btree_gist', 'btree_gist is installed');
select hasnt_extension('postgis', 'only the extensions we chose are installed (sanity check)');

create temp table overlap_probe (
  resource_id uuid not null,
  during tstzrange not null,
  exclude using gist (resource_id with =, during with &&)
);

insert into overlap_probe values
  ('00000000-0000-0000-0000-000000000001', tstzrange('2026-12-03 09:00+08', '2026-12-03 10:00+08'));

select throws_ok(
  $$insert into overlap_probe values
    ('00000000-0000-0000-0000-000000000001', tstzrange('2026-12-03 09:30+08', '2026-12-03 10:30+08'))$$,
  '23P01',
  null,
  'overlapping range on the same resource is rejected'
);

select lives_ok(
  $$insert into overlap_probe values
    ('00000000-0000-0000-0000-000000000001', tstzrange('2026-12-03 10:00+08', '2026-12-03 11:00+08'))$$,
  'back-to-back range on the same resource is allowed'
);

select * from finish();
rollback;
