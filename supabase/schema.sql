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
    or c in ('products', 'tailors', 'stores', 'posts', 'reviews', 'config', 'queue', 'badges')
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
       (row_uid = auth.uid() and c in ('orders', 'requests', 'reviews', 'jobs', 'queue', 'accounts', 'messages', 'devices'))
    or (c in ('tailors', 'stores', 'products', 'posts') and row_data->>'ownerId' = auth.uid()::text)
    or (c in ('jobs', 'messages', 'queue') and row_data->>'tailor' in (select public.my_shop_names()))
    or (c = 'orders' and exists (
          select 1 from jsonb_array_elements(row_data->'items') it
          where it->>'seller' in (select public.my_shop_names())))
    or (c = 'id_checks' and row_uid = auth.uid() and row_data->>'status' in ('pending', 'rejected'))
    or (c = 'id_photos' and row_uid = auth.uid() and not exists (
          select 1 from public.docs d
          where d.collection = 'id_checks' and d.id = row_uid::text and d.data->>'status' = 'approved'))
  );
$$;

-- can this signed-in user remove this record?
create or replace function public.can_delete(c text, row_uid uuid, row_data jsonb)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or auth.uid() is not null and (
       (c in ('tailors', 'stores', 'products', 'posts') and row_data->>'ownerId' = auth.uid()::text)
    or (c = 'queue' and row_data->>'tailor' in (select public.my_shop_names()))
    or (c = 'devices' and row_uid = auth.uid())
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

-- sign-up and sign-in checks run before anyone is signed in, so anonymous visitors may call these two
grant execute on function public.account_conflict(text, text, text) to anon, authenticated;
grant execute on function public.login_email(text, text) to anon, authenticated;
-- these are for signed-in people only
grant execute on function public.my_shop_names() to authenticated;
grant execute on function public.rename_shop(text, text) to authenticated;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- Verification: an admin-approved badge, ID checks and ID photos.
--  badges     everyone can read; only admins write (a person cannot award themselves a badge).
--  id_checks  the owner and admins read; the owner can send or replace it only while it is
--             pending or rejected, never once an admin has approved it.
--  id_photos  the owner and admins read; the owner cannot replace the photo after approval.
-- admin_verification() tells admins which accounts confirmed their email and phone (true/false only).
-- ---------------------------------------------------------------------------
create or replace function public.admin_verification()
returns table (uid uuid, email_ok boolean, phone_ok boolean)
language sql stable security definer set search_path = public, auth as $$
  select u.id, u.email_confirmed_at is not null, u.phone_confirmed_at is not null
  from auth.users u
  where public.is_admin();
$$;
revoke all on function public.admin_verification() from public, anon;
grant execute on function public.admin_verification() to authenticated;

-- ---------------------------------------------------------------------------
-- Account deletion: a signed-in person deletes their own account from the app or the web.
-- Refused while an order, sewing job or request is still in progress, and for admins.
-- Orders and sewing jobs stay on record for payments and payouts, with the buyer's name,
-- phone, address, measurements, notes and photos removed and the link to the account cut.
-- ---------------------------------------------------------------------------
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  me uuid := auth.uid();
  shops text[];
  open_work bigint;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  if public.is_admin() then
    raise exception 'admin_account';
  end if;

  select coalesce(array_agg(n), '{}') into shops from public.my_shop_names() as n;

  -- Stop while anything is still in progress, so nobody is left with unfinished work.
  select
    (select count(*) from public.docs d
      where d.collection in ('orders', 'jobs', 'requests') and d.uid = me
        and coalesce(d.data->>'status', '') not in ('delivered', 'cancelled', 'done'))
    + (select count(*) from public.docs d
      where d.collection = 'jobs' and d.data->>'tailor' = any(shops)
        and coalesce(d.data->>'status', '') not in ('delivered', 'cancelled'))
    + (select count(*) from public.docs d
      where d.collection = 'orders'
        and coalesce(d.data->>'status', '') not in ('delivered', 'cancelled')
        and exists (select 1 from jsonb_array_elements(coalesce(d.data->'items', '[]'::jsonb)) as i
                    where i->>'seller' = any(shops)))
  into open_work;

  if open_work > 0 then
    raise exception 'open_work';
  end if;

  -- Orders and sewing jobs stay on record for payments and payouts, without the buyer's personal details.
  update public.docs o
  set uid = null,
      data = jsonb_strip_nulls(jsonb_build_object(
        'id', o.data->'id', 'date', o.data->'date', 'status', o.data->'status', 'total', o.data->'total',
        'paid', o.data->'paid', 'payMethod', o.data->'payMethod', 'delivery', o.data->'delivery',
        'fee', o.data->'fee', 'commission', o.data->'commission', 'commissionPct', o.data->'commissionPct',
        'items', (select coalesce(jsonb_agg(i - 'mono'), '[]'::jsonb)
                    from jsonb_array_elements(coalesce(o.data->'items', '[]'::jsonb)) as i),
        'track', (select coalesce(jsonb_agg(jsonb_build_object('at', t->'at', 'kind', t->'kind')), '[]'::jsonb)
                    from jsonb_array_elements(coalesce(o.data->'track', '[]'::jsonb)) as t),
        'anonymized', true))
  where o.collection = 'orders' and o.uid = me;

  update public.docs j
  set uid = null,
      data = jsonb_strip_nulls(jsonb_build_object(
        'id', j.data->'id', 'date', j.data->'date', 'tailor', j.data->'tailor', 'garment', j.data->'garment',
        'handover', j.data->'handover', 'delivery', j.data->'delivery', 'payMethod', j.data->'payMethod',
        'payPlan', j.data->'payPlan', 'tailorMeasures', j.data->'tailorMeasures', 'price', j.data->'price',
        'payNow', j.data->'payNow', 'paid', j.data->'paid', 'fee', j.data->'fee', 'total', j.data->'total',
        'status', j.data->'status', 'commission', j.data->'commission', 'commissionPct', j.data->'commissionPct',
        'sewDays', j.data->'sewDays', 'sewDaysAt', j.data->'sewDaysAt', 'sewnAt', j.data->'sewnAt',
        'anonymized', true))
  where j.collection = 'jobs' and j.uid = me;

  -- Queue entries for this account or for the shops it owns (must run before the shops are removed).
  delete from public.docs
  where collection = 'queue' and (uid = me or data->>'tailor' = any(shops));

  -- Personal records that belong to this account, including feedback sent from the in-app prompt.
  delete from public.docs
  where uid = me
    and collection in ('accounts', 'id_checks', 'id_photos', 'badges', 'messages', 'requests', 'reviews', 'devices', 'feedback');

  -- Shops and listings owned by this account.
  delete from public.docs
  where collection in ('stores', 'tailors', 'products', 'posts')
    and data->>'ownerId' = me::text;

  -- Finally remove the sign-in itself. Its sessions and identities are removed with it.
  delete from auth.users where id = me;
end;
$fn$;

comment on function public.delete_my_account() is 'Deletes the signed-in account and its personal data. Refuses while orders, jobs or requests are still in progress.';

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------------------------------------------------------------------------
-- Feedback from the in-app prompt. Signed-in accounts only; one row per account.
create or replace function public.submit_feedback(p_rating int, p_message text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  me uuid := auth.uid();
  msg text := nullif(btrim(coalesce(p_message, '')), '');
begin
  if me is null or coalesce(auth.jwt() ->> 'email', '') = '' then
    raise exception 'not_signed_in';
  end if;
  if p_rating is null or p_rating < 1 or p_rating > 5 then
    raise exception 'bad_rating';
  end if;
  if msg is not null and char_length(msg) > 2000 then
    raise exception 'message_too_long';
  end if;

  -- One row per account: a new submission replaces the earlier one.
  insert into public.docs (collection, id, uid, data, updated_at)
  values (
    'feedback',
    me::text,
    me,
    jsonb_build_object(
      'rating', p_rating,
      'message', msg,
      'date', to_char(now() at time zone 'utc', 'YYYY-MM-DD')
    ),
    now()
  )
  on conflict (collection, id) do update
    set data = excluded.data,
        updated_at = excluded.updated_at;
end;
$fn$;

revoke all on function public.submit_feedback(int, text) from public, anon;
grant execute on function public.submit_feedback(int, text) to authenticated;
comment on function public.submit_feedback(int, text) is 'Saves the rating and optional message from the in-app feedback prompt for the signed-in account. One row per account.';

-- ---------------------------------------------------------------------------
-- Push notifications: when an order or sewing job changes status, the buyer's phones are told.
-- A phone keeps one record: collection 'devices', id = its push token, uid = the person signed in on it.
-- A database trigger asks the push-status Edge Function (supabase/functions/push-status) to send,
-- through pg_net. The shared secret is kept in Vault and is never shown; the function checks it with
-- push_secret_matches. The function address below is this project's: change it for a new project.
-- ---------------------------------------------------------------------------
create extension if not exists supabase_vault;
create extension if not exists pg_net with schema extensions;

do $$
begin
  if not exists (select 1 from vault.secrets where name = 'push_trigger_secret') then
    perform vault.create_secret(
      replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
      'push_trigger_secret',
      'Shared secret the database sends to the push-status Edge Function');
  end if;
end
$$;

-- Only the function (with the service role) may ask whether a secret is the right one.
create or replace function public.push_secret_matches(p text)
returns boolean language sql stable security definer set search_path = '' as $$
  select p is not null and exists (
    select 1 from vault.decrypted_secrets where name = 'push_trigger_secret' and decrypted_secret = p);
$$;
revoke all on function public.push_secret_matches(text) from public, anon, authenticated;
grant execute on function public.push_secret_matches(text) to service_role;

-- A phone's push token belongs to whoever is signed in on it now. Registering it removes any other
-- account's record of the same token, so an earlier account's order updates stop reaching this phone.
create or replace function public.register_push_token(p_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $fn$
begin
  if auth.uid() is null then
    raise exception 'not_signed_in';
  end if;
  if p_token is null or length(p_token) < 20 or length(p_token) > 4096 then
    raise exception 'bad_token';
  end if;
  delete from public.docs
  where collection = 'devices' and id = p_token and uid is distinct from auth.uid();
  insert into public.docs (collection, id, uid, data, updated_at)
  values ('devices', p_token, auth.uid(),
          jsonb_build_object('token', p_token, 'platform', 'android', 'date', now()), now())
  on conflict (collection, id) do update
    set uid = excluded.uid, data = excluded.data, updated_at = excluded.updated_at;
end;
$fn$;

-- Signing out removes this phone's token, so order updates for that account stop arriving.
create or replace function public.release_push_token(p_token text)
returns void
language sql
security definer
set search_path = ''
as $fn$
  delete from public.docs
  where collection = 'devices' and id = p_token and uid = auth.uid();
$fn$;

revoke all on function public.register_push_token(text) from public, anon;
grant execute on function public.register_push_token(text) to authenticated;
revoke all on function public.release_push_token(text) from public, anon;
grant execute on function public.release_push_token(text) to authenticated;

-- Runs after an order or job status changes. A failed request is only logged, so it never blocks the change.
create or replace function public.push_on_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  shared text;
begin
  begin
    select decrypted_secret into shared from vault.decrypted_secrets where name = 'push_trigger_secret';
    perform net.http_post(
      url := 'https://gswopxjmpsmvxdbhbncg.supabase.co/functions/v1/push-status',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', shared),
      body := jsonb_build_object('collection', new.collection, 'id', new.id, 'uid', new.uid, 'status', new.data->>'status'),
      timeout_milliseconds := 10000);
  exception when others then
    raise warning 'push not sent: %', sqlerrm;
  end;
  return new;
end;
$fn$;
revoke all on function public.push_on_status_change() from public, anon, authenticated;

drop trigger if exists push_on_status_change on public.docs;
create trigger push_on_status_change
  after update on public.docs
  for each row
  when (new.collection in ('orders', 'jobs') and new.uid is not null
        and old.data->>'status' is distinct from new.data->>'status')
  execute function public.push_on_status_change();
