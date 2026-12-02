-- Session 001: extensions only. Tenancy tables arrive in session 002.
create schema if not exists extensions;

-- Required for the bookings exclusion constraint (ADR-002): `resource_id with =` inside GiST.
create extension if not exists btree_gist with schema extensions;

-- pgTAP is test-only: each test file creates it inside its own rolled-back transaction,
-- so it never reaches production.
