-- Scheduled visits, a history that can't lose anything, and households.
--
-- Everything here only adds to what exists: no table or column is removed.
-- The app as it was before this file keeps working once it has run, except
-- that a repeat visitor whose last exit was never logged is refused at the
-- gate until they're signed out, which only the new app can do. So release
-- the new app straight after running it.

-- ---------------------------------------------------------------------------
-- 1. People can be switched off instead of deleted
-- ---------------------------------------------------------------------------
-- Deleting someone with visits behind them either failed (the entry log is
-- append-only) or took their name out of the history. A deactivated person
-- keeps their row, so the history still says who they were, but every access
-- rule stops recognising them at once: the rules all ask one of the
-- functions below, and those now answer null.

alter table public.profiles
  add column deactivated_at timestamptz,
  add column is_primary_contact boolean not null default false;

create or replace function private.current_estate_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select estate_id from public.profiles where id = auth.uid() and deactivated_at is null;
$$;

create or replace function private.current_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid() and deactivated_at is null;
$$;

create function private.current_house_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select house_id from public.profiles where id = auth.uid() and deactivated_at is null;
$$;

-- ---------------------------------------------------------------------------
-- 2. Nothing in the history can vanish or cross estates
-- ---------------------------------------------------------------------------
-- A pass, person or house that the history mentions can no longer be deleted
-- from under it. (Deleting a whole estate still takes everything with it.)
-- Pairing house_id with estate_id also means a house from another estate can
-- never be attached to a person, a pass or a visit, whichever way it's tried.
-- The names are kept because the app's queries refer to them.

alter table public.houses add constraint houses_id_estate_id_key unique (id, estate_id);

alter table public.profiles
  drop constraint profiles_house_id_fkey,
  add constraint profiles_house_id_fkey
    foreign key (house_id, estate_id) references public.houses (id, estate_id);

alter table public.visitor_passes
  drop constraint visitor_passes_house_id_fkey,
  add constraint visitor_passes_house_id_fkey
    foreign key (house_id, estate_id) references public.houses (id, estate_id),
  drop constraint visitor_passes_resident_id_fkey,
  add constraint visitor_passes_resident_id_fkey
    foreign key (resident_id) references public.profiles (id);

alter table public.entry_log
  drop constraint entry_log_house_id_fkey,
  add constraint entry_log_house_id_fkey
    foreign key (house_id, estate_id) references public.houses (id, estate_id),
  drop constraint entry_log_pass_id_fkey,
  add constraint entry_log_pass_id_fkey
    foreign key (pass_id) references public.visitor_passes (id),
  drop constraint entry_log_guard_id_fkey,
  add constraint entry_log_guard_id_fkey
    foreign key (guard_id) references public.profiles (id),
  drop constraint entry_log_approved_by_fkey,
  add constraint entry_log_approved_by_fkey
    foreign key (approved_by) references public.profiles (id),
  drop constraint entry_log_exit_confirmed_by_fkey,
  add constraint entry_log_exit_confirmed_by_fkey
    foreign key (exit_confirmed_by) references public.profiles (id);

-- ---------------------------------------------------------------------------
-- 3. Scheduled visits
-- ---------------------------------------------------------------------------
-- A pass says when a visitor is expected to arrive: a day, a from time and an
-- until time. It says nothing about leaving. Visitors leave when they like,
-- and stay "inside" until a guard signs them out or the resident says they've
-- already gone.

alter table public.entry_log
  -- When this particular visitor was expected to arrive. Kept on the visit,
  -- not only on the pass, so rescheduling a repeat pass doesn't rewrite the
  -- visits already made.
  add column expected_from timestamptz,
  add column expected_until timestamptz,
  -- Someone leaving on a standing exit pass who was never logged coming in.
  add column exit_only boolean not null default false,
  -- How we know they left: a guard checked their exit code, a guard saw them
  -- go without one, or the resident said so.
  add column exit_how text check (exit_how in ('code', 'guard', 'resident'));

-- Each visit keeps its own copy of who came and to which house, so editing
-- or moving things later never rewrites what happened.
alter table public.entry_log disable trigger protect_entry_log_exit_updates;

update public.entry_log
  set exit_only = true
  where pass_id is not null and visitor_name is not null;

-- Until now an exit code was the only way out.
update public.entry_log
  set exit_how = 'code'
  where exit_confirmed_at is not null;

update public.entry_log e
  set visitor_name = coalesce(e.visitor_name, p.visitor_name),
      visitor_phone = coalesce(e.visitor_phone, p.visitor_phone),
      vehicle_plate = coalesce(e.vehicle_plate, p.vehicle_plate),
      house_id = coalesce(e.house_id, p.house_id)
  from public.visitor_passes p
  where p.id = e.pass_id;

alter table public.entry_log enable trigger protect_entry_log_exit_updates;

-- One pass, one visit at a time: the same code can't let a second person in
-- while the first is still inside, even if two guards press at once.
--
-- If a pass already has two open visits, this stops the whole migration and
-- nothing changes. Check first, and have a guard sign the older one out:
--   select pass_id, count(*) from public.entry_log
--   where result = 'allowed' and exit_confirmed_at is null and pass_id is not null
--   group by pass_id having count(*) > 1;
create unique index entry_log_one_open_visit_per_pass
  on public.entry_log (pass_id)
  where result = 'allowed' and exit_confirmed_at is null;

create index entry_log_pass_idx on public.entry_log (pass_id);
create index entry_log_open_visits_idx
  on public.entry_log (estate_id, time_in)
  where result = 'allowed' and exit_confirmed_at is null;
create index profiles_house_idx on public.profiles (house_id);

create function private.fill_entry_log()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  pass public.visitor_passes%rowtype;
  today date := (now() at time zone 'Africa/Harare')::date;
  day date;
begin
  -- The time is the database's, never the device's.
  if auth.role() is distinct from 'service_role' then
    new.time_in := now();
    if new.exit_confirmed_at is not null then
      new.exit_confirmed_at := now();
    end if;
  end if;

  new.exit_only := new.exit_confirmed_at is not null;
  new.exit_how := case when new.exit_only then 'code' end;
  new.expected_from := null;
  new.expected_until := null;

  if new.pass_id is null then
    return new;
  end if;

  select * into pass from public.visitor_passes where id = new.pass_id and estate_id = new.estate_id;
  if not found then
    raise exception 'that pass does not belong to this estate';
  end if;

  new.visitor_name := pass.visitor_name;
  new.visitor_phone := pass.visitor_phone;
  new.vehicle_plate := pass.vehicle_plate;
  new.house_id := pass.house_id;

  if new.result = 'allowed' and not new.exit_only then
    -- A repeat visitor is expected at the same times every day they come.
    day := case when pass.pass_type = 'one_visit' then pass.valid_from else today end;
    new.expected_from := (day + pass.arrival_time_start) at time zone 'Africa/Harare';
    new.expected_until := (day + pass.arrival_time_end) at time zone 'Africa/Harare';
  end if;

  return new;
end;
$$;

create trigger fill_entry_log
  before insert on public.entry_log
  for each row execute function private.fill_entry_log();

create or replace function private.protect_entry_log_exit_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  leaving boolean := new.exit_confirmed_at is distinct from old.exit_confirmed_at
    or new.exit_confirmed_by is distinct from old.exit_confirmed_by;
begin
  if auth.role() = 'service_role' then
    return new;
  end if;

  -- Every column not named here is history and stays as it was written.
  if (to_jsonb(new) - array['exit_code', 'exit_code_generated_at', 'exit_confirmed_at', 'exit_confirmed_by', 'exit_how'])
    is distinct from
     (to_jsonb(old) - array['exit_code', 'exit_code_generated_at', 'exit_confirmed_at', 'exit_confirmed_by', 'exit_how'])
  then
    raise exception 'entry_log is append-only: only exit-tracking columns may be updated';
  end if;

  if old.exit_confirmed_at is not null then
    raise exception 'this visit has already been finalized and cannot be changed further';
  end if;

  if private.current_role() = 'resident' then
    if old.exit_code is not null
      and (new.exit_code is distinct from old.exit_code
        or new.exit_code_generated_at is distinct from old.exit_code_generated_at)
    then
      raise exception 'an exit code has already been generated for this visit';
    end if;
    -- A resident can say their own visitor has already gone, for example in
    -- the resident's car. It is always recorded as the resident's word.
    if leaving then
      if new.exit_confirmed_at is null then
        raise exception 'a visitor who has left cannot be put back inside';
      end if;
      new.exit_confirmed_at := now();
      new.exit_confirmed_by := auth.uid();
      new.exit_how := 'resident';
    elsif new.exit_how is distinct from old.exit_how then
      raise exception 'exit_how is only set when a visitor leaves';
    end if;
  elsif private.current_role() in ('guard', 'manager') then
    if new.exit_code is distinct from old.exit_code
      and (old.exit_code is not null
        or (new.exit_code is not null and not exists (
          select 1
          from public.visitor_passes vp
          where vp.code = new.exit_code
            and vp.estate_id = new.estate_id
            and vp.pass_kind = 'exit'
            and vp.status in ('active', 'used')
        )))
    then
      raise exception 'guards cannot change a resident''s exit code';
    end if;

    if leaving then
      if new.exit_confirmed_at is null or new.exit_confirmed_by is distinct from auth.uid() then
        raise exception 'an exit confirmation must set exit_confirmed_at and exit_confirmed_by to the confirming user';
      end if;
      new.exit_confirmed_at := now();
      -- With no code on the visit there was none to check, whatever was sent.
      new.exit_how := case when new.exit_code is null or new.exit_how = 'guard' then 'guard' else 'code' end;
    elsif new.exit_how is distinct from old.exit_how then
      raise exception 'exit_how is only set when a visitor leaves';
    end if;
  else
    raise exception 'not allowed';
  end if;

  return new;
end;
$$;

-- As before, plus: a guard can only write entries under their own name.
drop policy "guards and managers write entry log" on public.entry_log;
create policy "guards and managers write entry log"
  on public.entry_log for insert
  with check (
    estate_id = private.current_estate_id()
    and private.current_role() in ('guard', 'manager')
    and guard_id = auth.uid()
    and (
      (
        exit_code is null
        and exit_code_generated_at is null
        and exit_confirmed_at is null
        and exit_confirmed_by is null
      )
      or (
        exit_code is not null
        and exit_code_generated_at is not null
        and exit_confirmed_at is not null
        and exit_confirmed_by = auth.uid()
        and exists (
          select 1 from public.visitor_passes vp
          where vp.code = exit_code
            and vp.estate_id = private.current_estate_id()
            and vp.pass_kind = 'exit'
            and vp.status in ('active', 'used')
        )
      )
    )
  );

-- A resident's pass is always for the house they live in.
drop policy "residents create own passes" on public.visitor_passes;
create policy "residents create own passes"
  on public.visitor_passes for insert
  with check (
    estate_id = private.current_estate_id()
    and private.current_role() = 'resident'
    and resident_id = auth.uid()
    and house_id = private.current_house_id()
    and status = 'active'
  );

-- One code per guest: while someone is still inside, the resident who invited
-- them can't make them another code until they've left. A guest is known by
-- their phone number. As in the app, a visit from before arrival times were
-- kept only counts as inside today and the day after, because many of those
-- never had their exit logged. It runs with the resident's own access, so it
-- can't be used to find out about a neighbour's visitors.
create function private.check_guest_not_inside()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.pass_kind = 'entry' and exists (
    select 1
    from public.visitor_passes p
    join public.entry_log e on e.pass_id = p.id
    where p.resident_id = new.resident_id
      and p.pass_kind = 'entry'
      and p.visitor_phone = new.visitor_phone
      and e.result = 'allowed'
      and e.exit_confirmed_at is null
      and (
        e.expected_from is not null
        or (e.time_in at time zone 'Africa/Harare')::date >= (now() at time zone 'Africa/Harare')::date - 1
      )
  ) then
    -- The app looks for this message.
    raise exception 'guest_still_inside';
  end if;
  return new;
end;
$$;

create trigger check_guest_not_inside
  before insert on public.visitor_passes
  for each row execute function private.check_guest_not_inside();

-- A resident may also move their own pass to other dates, as long as nobody
-- has used it yet. Everything else about it stays fixed.
create or replace function private.protect_visitor_pass_resident_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.role() = 'service_role' or private.current_role() is distinct from 'resident' then
    return new;
  end if;

  if (to_jsonb(new) - array['status', 'valid_from', 'valid_until', 'arrival_time_start', 'arrival_time_end'])
    is distinct from
     (to_jsonb(old) - array['status', 'valid_from', 'valid_until', 'arrival_time_start', 'arrival_time_end'])
  then
    raise exception 'residents can only cancel their own pass or change when it is for';
  end if;

  if old.status <> 'active' then
    raise exception 'this pass has already been used or cancelled';
  end if;
  if new.status not in ('active', 'cancelled') then
    raise exception 'residents can only cancel an active pass, never change its status any other way';
  end if;

  return new;
end;
$$;

-- The link is checked when it is made. Checking it again on every update
-- meant a one-time exit code could never be used once the visitor it was
-- linked to had arrived, because arriving marks their entry pass "used".
drop trigger check_linked_pass_trigger on public.visitor_passes;
create trigger check_linked_pass_trigger
  before insert or update of linked_pass_id on public.visitor_passes
  for each row execute function private.check_linked_pass();

-- ---------------------------------------------------------------------------
-- 4. Households
-- ---------------------------------------------------------------------------
-- A household is simply the residents of a house, so there is nothing extra
-- to store or keep in step except which of them is the main contact. Counts
-- are always worked out from the people themselves.

create unique index profiles_one_primary_contact_per_house
  on public.profiles (house_id)
  where is_primary_contact;

create function private.prepare_household_member()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role <> 'resident' or new.deactivated_at is not null then
    new.is_primary_contact := false;
  elsif tg_op = 'UPDATE' and new.house_id is distinct from old.house_id then
    new.is_primary_contact := false;
  elsif new.is_primary_contact and (tg_op = 'INSERT' or not old.is_primary_contact) then
    -- Choosing one takes it from whoever had it, in the same step.
    update public.profiles
      set is_primary_contact = false
      where house_id = new.house_id and is_primary_contact and id <> new.id;
  elsif tg_op = 'UPDATE' and old.is_primary_contact and not new.is_primary_contact and pg_trigger_depth() = 1 then
    raise exception 'choose another main contact instead, so the house is never without one';
  end if;
  return new;
end;
$$;

create trigger prepare_household_member
  before insert or update of house_id, deactivated_at, is_primary_contact on public.profiles
  for each row execute function private.prepare_household_member();

-- A house with anyone in it always has a main contact: when there is none,
-- whoever has been registered there longest.
create function private.ensure_primary_contact(house uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.profiles
    set is_primary_contact = true
    where id = (
      select id from public.profiles
      where house_id = house and role = 'resident' and deactivated_at is null
      order by created_at, id
      limit 1
    )
    and not exists (select 1 from public.profiles where house_id = house and is_primary_contact);
$$;

create function private.after_household_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op <> 'INSERT' and old.house_id is not null then
    perform private.ensure_primary_contact(old.house_id);
  end if;
  if tg_op <> 'DELETE' and new.house_id is not null then
    perform private.ensure_primary_contact(new.house_id);
  end if;

  if tg_op = 'UPDATE' then
    -- Visitors they've already invited are coming to see them, so an unused
    -- pass follows them to the new house. Past visits keep the old one.
    if new.house_id is distinct from old.house_id and new.house_id is not null then
      update public.visitor_passes
        set house_id = new.house_id
        where resident_id = new.id and status = 'active';
    end if;

    if new.deactivated_at is not null and old.deactivated_at is null then
      update public.visitor_passes set status = 'cancelled' where resident_id = new.id and status = 'active';
      update public.shifts set ended_at = now() where guard_id = new.id and ended_at is null;
      update public.duty_schedule set status = 'cancelled'
        where guard_id = new.id and status = 'scheduled'
          and duty_date >= (now() at time zone 'Africa/Harare')::date;
      delete from public.push_subscriptions where profile_id = new.id;
    end if;
  end if;

  return null;
end;
$$;

create trigger after_household_change
  after insert or delete or update of house_id, deactivated_at on public.profiles
  for each row execute function private.after_household_change();

create or replace function private.protect_profile_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  managing_someone_else boolean :=
    coalesce(private.current_role() = 'manager' and old.id <> auth.uid(), false);
begin
  -- Changes one of the triggers above makes on its own have already been
  -- through this check on the way in.
  if auth.role() = 'service_role' or pg_trigger_depth() > 1 then
    return new;
  end if;

  if new.role is distinct from old.role then
    raise exception 'role cannot be changed this way';
  end if;
  if new.estate_id is distinct from old.estate_id then
    raise exception 'estate_id cannot be changed this way';
  end if;
  if new.house_id is distinct from old.house_id and not managing_someone_else then
    raise exception 'house_id can only be changed by a manager editing someone else''s profile';
  end if;
  if new.is_primary_contact is distinct from old.is_primary_contact and not managing_someone_else then
    raise exception 'the main contact can only be changed by a manager';
  end if;
  if new.deactivated_at is distinct from old.deactivated_at
    and not (managing_someone_else and old.role in ('resident', 'guard'))
  then
    raise exception 'only a manager can switch a resident or guard off or on';
  end if;
  if new.email_change_locked_at is distinct from old.email_change_locked_at
    or new.email_sync_broken is distinct from old.email_sync_broken
    or new.email_sync_auth_token is distinct from old.email_sync_auth_token
    or (old.email_sync_broken and new.email is distinct from old.email)
  then
    if not managing_someone_else then
      raise exception 'the login email lock can only be changed by a manager editing someone else''s profile';
    end if;
  end if;

  return new;
end;
$$;

-- Everyone already registered: the protection above only knows managers.
alter table public.profiles disable trigger protect_profile_privileged_columns;
select private.ensure_primary_contact(id) from public.houses;
alter table public.profiles enable trigger protect_profile_privileged_columns;

-- ---------------------------------------------------------------------------
-- 5. Residents see their own household and the staff, not the whole estate
-- ---------------------------------------------------------------------------

drop policy "read own estate profiles" on public.profiles;
create policy "read own estate profiles"
  on public.profiles for select
  using (
    estate_id = private.current_estate_id()
    and (
      private.current_role() in ('guard', 'manager')
      or id = auth.uid()
      or role in ('guard', 'manager')
      or house_id = private.current_house_id()
    )
  );

drop policy "update own profile" on public.profiles;
create policy "update own profile"
  on public.profiles for update
  using (id = auth.uid() and private.current_role() is not null)
  with check (id = auth.uid());

drop policy "read blocked list" on public.blocked_list;
create policy "read blocked list"
  on public.blocked_list for select
  using (estate_id = private.current_estate_id() and private.current_role() in ('guard', 'manager'));
