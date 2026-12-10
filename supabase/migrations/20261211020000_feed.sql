-- Session 023: club feed and announcements (ADR-026). Defaults proposed to Bryan 2026-12-11
-- [Confirm]: owner/admin/front desk post; owner/admin pin and archive any post, front desk edit
-- and archive their own; plain text (no HTML stored or rendered) + one optional photo; no
-- notification on a new post.

create table public.feed_posts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  author_id uuid references auth.users (id) on delete set null,
  title text check (char_length(btrim(title)) between 1 and 120),
  body text not null check (char_length(btrim(body)) between 1 and 5000),
  -- Object path in the public `feed` bucket, always under the company's own folder.
  image_path text check (image_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(webp|png)$'),
  image_alt text check (char_length(image_alt) <= 200),
  pinned boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (image_path is null or split_part(image_path, '/', 1) = org_id::text)
);
create index feed_posts_org_idx on public.feed_posts (org_id, pinned desc, created_at desc)
  where archived_at is null;
create trigger feed_posts_audit after insert or update or delete on public.feed_posts
  for each row execute function private.audit_row_change('id', '');

alter table public.feed_posts enable row level security;
revoke all on public.feed_posts from anon, authenticated;
grant select on public.feed_posts to authenticated;
-- Members read live posts; staff roles also see archived ones; support visits read all.
create policy feed_posts_select on public.feed_posts for select to authenticated
using (
  public.has_support_access(org_id)
  or (public.is_org_member(org_id)
      and (archived_at is null
           or public.has_org_role(org_id, array['owner', 'admin', 'staff']::public.org_role[])))
);

create function private.require_feed_writer(p_org_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_org_id is null
     or not public.has_org_role(p_org_id, array['owner', 'admin', 'staff']::public.org_role[])
     or not public.org_is_active(p_org_id) then
    raise exception 'Only club staff can post to the feed.' using errcode = '42501';
  end if;
end;
$$;
revoke all on function private.require_feed_writer(uuid) from public, anon, authenticated;

-- Create (p_post_id null) or edit. Front desk may edit only their own posts.
create function public.save_feed_post(
  p_org_id uuid,
  p_body text,
  p_title text default null,
  p_image_path text default null,
  p_image_alt text default null,
  p_post_id uuid default null
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_post public.feed_posts;
begin
  perform private.require_feed_writer(p_org_id);
  if p_image_path is not null and nullif(btrim(p_image_alt), '') is null then
    raise exception 'Describe the photo for people who can''t see it.' using errcode = '22023', hint = 'image_alt';
  end if;
  begin
    if p_post_id is null then
      insert into public.feed_posts (org_id, author_id, title, body, image_path, image_alt)
      values (p_org_id, auth.uid(), nullif(btrim(p_title), ''), btrim(p_body), p_image_path,
              nullif(btrim(p_image_alt), ''))
      returning id into v_id;
    else
      select * into v_post from public.feed_posts where id = p_post_id and org_id = p_org_id for update;
      if v_post.id is null
         or (v_post.author_id is distinct from auth.uid()
             and not public.has_org_role(p_org_id, array['owner', 'admin']::public.org_role[])) then
        raise exception 'Post not found.' using errcode = 'P0002';
      end if;
      update public.feed_posts
      set title = nullif(btrim(p_title), ''), body = btrim(p_body), image_path = p_image_path,
          image_alt = nullif(btrim(p_image_alt), ''), updated_at = now()
      where id = p_post_id
      returning id into v_id;
    end if;
  exception when check_violation or not_null_violation then
    raise exception 'Write up to 5,000 characters (title up to 120), with a photo from this club.'
      using errcode = '22023', hint = 'bad_post';
  end;
  return v_id;
end;
$$;
revoke all on function public.save_feed_post(uuid, text, text, text, text, uuid) from public, anon;
grant execute on function public.save_feed_post(uuid, text, text, text, text, uuid) to authenticated;

-- Owner/admin pin any post; archive: owner/admin any, front desk their own. Never deleted.
create function public.set_feed_post_state(p_post_id uuid, p_pinned boolean default null, p_archived boolean default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_post public.feed_posts;
  v_manager boolean;
begin
  select * into v_post from public.feed_posts where id = p_post_id for update;
  if v_post.id is null then
    raise exception 'Post not found.' using errcode = 'P0002';
  end if;
  perform private.require_feed_writer(v_post.org_id);
  v_manager := public.has_org_role(v_post.org_id, array['owner', 'admin']::public.org_role[]);
  if p_pinned is not null and not v_manager then
    raise exception 'Only the club''s owner or admins can pin posts.' using errcode = '42501';
  end if;
  if p_archived is not null and not v_manager and v_post.author_id is distinct from auth.uid() then
    raise exception 'You can only archive your own posts.' using errcode = '42501';
  end if;
  update public.feed_posts
  set pinned = case when p_archived then false else coalesce(p_pinned, pinned) end,
      archived_at = case when p_archived is null then archived_at
                         when p_archived then coalesce(archived_at, now()) else null end,
      updated_at = now()
  where id = p_post_id;
end;
$$;
revoke all on function public.set_feed_post_state(uuid, boolean, boolean) from public, anon;
grant execute on function public.set_feed_post_state(uuid, boolean, boolean) to authenticated;

-- Feed with author display names (first name only for members: no contact details).
create function public.get_feed(p_org_id uuid, p_include_archived boolean default false, p_limit integer default 50)
returns table (
  id uuid,
  title text,
  body text,
  image_path text,
  image_alt text,
  pinned boolean,
  archived boolean,
  created_at timestamptz,
  updated_at timestamptz,
  author_id uuid,
  author_name text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.id, p.title, p.body, p.image_path, p.image_alt, p.pinned, p.archived_at is not null,
         p.created_at, p.updated_at, p.author_id,
         coalesce(nullif(split_part(btrim(pr.full_name), ' ', 1), ''), 'The club')
  from public.feed_posts p
  left join public.profiles pr on pr.id = p.author_id
  where p.org_id = p_org_id and (p_include_archived or p.archived_at is null)
  order by p.archived_at is not null, p.pinned desc, p.created_at desc
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;
revoke all on function public.get_feed(uuid, boolean, integer) from public, anon;
grant execute on function public.get_feed(uuid, boolean, integer) to authenticated;

------------------------------------------------------------------------------------------------
-- Storage: public `feed` bucket. 2 MB, PNG/WebP only (the app re-encodes, which drops EXIF).
------------------------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('feed', 'feed', true, 2097152, array['image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create function public.can_write_feed_object(p_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_folder text := split_part(p_name, '/', 1);
begin
  if v_folder !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  return public.has_org_role(v_folder::uuid, array['owner', 'admin', 'staff']::public.org_role[])
     and public.org_is_active(v_folder::uuid);
end;
$$;
revoke all on function public.can_write_feed_object(text) from public, anon;
grant execute on function public.can_write_feed_object(text) to authenticated;

create policy feed_objects_select on storage.objects for select to authenticated
  using (bucket_id = 'feed' and public.can_write_feed_object(name));
create policy feed_objects_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'feed' and public.can_write_feed_object(name));
create policy feed_objects_delete on storage.objects for delete to authenticated
  using (bucket_id = 'feed' and public.can_write_feed_object(name));
