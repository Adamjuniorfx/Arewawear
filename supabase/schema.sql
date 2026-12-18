-- ArewaWear backend. Run this in Supabase > SQL Editor > New query > Run.
-- Safe to run again on an existing project: it updates the rules without losing data.

-- ---------- storage: one table for every shop record ----------
create table if not exists public.docs (
  collection text not null,
  id         text not null,
  uid        uuid,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (collection, id)
);
create index if not exists docs_uid_idx on public.docs (uid);

-- admins: Supabase user ids allowed to manage everything
create table if not exists public.admins (uid uuid primary key);
alter table public.docs enable row level security;
alter table public.admins enable row level security;

-- ---------- who is who ----------
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where uid = auth.uid());
$$;

-- names of the tailor / seller shops owned by the signed-in user
create or replace function public.my_shop_names()
returns setof text language sql stable security definer set search_path = public as $$
  select data->>'name' from public.docs
  where collection in ('tailors', 'stores') and data->>'ownerId' = auth.uid()::text;
$$;

-- can this signed-in user read this record?
create or replace function public.can_read(c text, row_uid uuid, row_data jsonb)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin()
    or c in ('products', 'tailors', 'stores', 'posts', 'reviews', 'config', 'queue')
    or (auth.uid() is not null and row_uid = auth.uid())
    or (c = 'orders' and exists (
          select 1 from jsonb_array_elements(row_data->'items') it
          where it->>'seller' in (select public.my_shop_names())))
    or (c in ('jobs', 'messages', 'queue') and row_data->>'tailor' in (select public.my_shop_names()));
$$;

-- can this signed-in user add or change this record?
create or replace function public.can_write(c text, row_uid uuid, row_data jsonb)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or auth.uid() is not null and (
       (row_uid = auth.uid() and c in ('orders', 'requests', 'reviews', 'jobs', 'queue', 'accounts', 'messages'))
    or (c in ('tailors', 'stores', 'products', 'posts') and row_data->>'ownerId' = auth.uid()::text)
    or (c in ('jobs', 'messages', 'queue') and row_data->>'tailor' in (select public.my_shop_names()))
    or (c = 'orders' and exists (
          select 1 from jsonb_array_elements(row_data->'items') it
          where it->>'seller' in (select public.my_shop_names())))
  );
$$;

-- can this signed-in user remove this record?
create or replace function public.can_delete(c text, row_uid uuid, row_data jsonb)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or auth.uid() is not null and (
       (c in ('tailors', 'stores', 'products', 'posts') and row_data->>'ownerId' = auth.uid()::text)
    or (c = 'queue' and row_data->>'tailor' in (select public.my_shop_names()))
  );
$$;

-- ---------- rules ----------
drop policy if exists "storefront is public" on public.docs;
drop policy if exists "own records or admin" on public.docs;
drop policy if exists "add records" on public.docs;
drop policy if exists "change records" on public.docs;
drop policy if exists "remove records" on public.docs;
drop policy if exists "read what you may see" on public.docs;
drop policy if exists "add what you may add" on public.docs;
drop policy if exists "change what you may change" on public.docs;
drop policy if exists "remove what you may remove" on public.docs;

create policy "read what you may see" on public.docs for select
  using (public.can_read(collection, uid, data));
create policy "add what you may add" on public.docs for insert
  with check (public.can_write(collection, uid, data));
create policy "change what you may change" on public.docs for update
  using (public.can_write(collection, uid, data))
  with check (public.can_write(collection, uid, data));
create policy "remove what you may remove" on public.docs for delete
  using (public.can_delete(collection, uid, data));

-- ---------- helper calls the app makes ----------
-- signing up: which of username / email / phone is already taken?
create or replace function public.account_conflict(p_username text, p_email text, p_phone text)
returns text language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from public.docs where collection = 'accounts' and data->>'username' = p_username) then 'username'
    when exists (select 1 from public.docs where collection = 'accounts' and data->>'email' = p_email) then 'email'
    when p_phone <> '' and exists (select 1 from public.docs where collection = 'accounts' and data->>'phone' = p_phone) then 'phone'
  end;
$$;

-- signing in: find the email for a username, email or phone (the app then signs in with that email)
create or replace function public.login_email(p_ident text, p_phone text)
returns text language sql stable security definer set search_path = public as $$
  select data->>'email' from public.docs
  where collection = 'accounts'
    and (data->>'email' = p_ident or data->>'username' = p_ident or (p_phone <> '' and data->>'phone' = p_phone))
  limit 1;
$$;

-- a shop owner renames their shop: move its reviews, jobs, chats, posts and product sellers to the new name
create or replace function public.rename_shop(p_old text, p_new text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_old not in (select public.my_shop_names()) and not public.is_admin() then
    raise exception 'not your shop';
  end if;
  if p_old = p_new then return; end if;
  update public.docs set data = jsonb_set(data, '{tailor}', to_jsonb(p_new))
    where collection in ('reviews', 'jobs', 'messages', 'posts', 'queue') and data->>'tailor' = p_old;
  update public.docs set data = jsonb_set(data, '{seller}', to_jsonb(p_new))
    where collection = 'products' and data->>'seller' = p_old;
  update public.docs set data = jsonb_set(data, '{items}', (
      select coalesce(jsonb_agg(case when it->>'seller' = p_old then jsonb_set(it, '{seller}', to_jsonb(p_new)) else it end), '[]'::jsonb)
      from jsonb_array_elements(data->'items') it))
    where collection = 'orders' and exists (
      select 1 from jsonb_array_elements(data->'items') it where it->>'seller' = p_old);
end;
$$;

-- anonymous visitors need the right to call these (they are safe: they reveal nothing beyond what is needed)
grant execute on function public.account_conflict(text, text, text) to anon, authenticated;
grant execute on function public.login_email(text, text) to anon, authenticated;
grant execute on function public.my_shop_names() to anon, authenticated;
grant execute on function public.rename_shop(text, text) to authenticated;
grant execute on function public.is_admin() to anon, authenticated;
