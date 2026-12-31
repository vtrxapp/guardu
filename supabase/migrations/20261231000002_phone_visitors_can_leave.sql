-- A visitor let in after the guard phoned the resident has a visit but no
-- pass. Residents could see those visits but not change them, so they couldn't
-- make an exit code for them or say they had already left. This gives the
-- resident who said yes the same two things they can do for their own passes.
-- What may change is still decided by protect_entry_log_exit_updates.
create policy "residents update visits they agreed by phone"
  on public.entry_log for update
  using (
    estate_id = private.current_estate_id()
    and private.current_role() = 'resident'
    and result = 'allowed'
    and pass_id is null
    and approved_by = auth.uid()
  )
  with check (
    estate_id = private.current_estate_id()
    and private.current_role() = 'resident'
    and result = 'allowed'
    and pass_id is null
    and approved_by = auth.uid()
  );

-- One code per guest, as before, now also counting a guest who is inside
-- because the resident said yes by phone. The resident can end those visits
-- themselves from here on, so this can't leave them stuck.
create or replace function private.check_guest_not_inside()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.pass_kind = 'entry' and (
    exists (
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
    )
    or exists (
      select 1
      from public.entry_log e
      where e.approved_by = new.resident_id
        and e.pass_id is null
        and e.visitor_phone = new.visitor_phone
        and e.result = 'allowed'
        and e.exit_confirmed_at is null
        and (e.time_in at time zone 'Africa/Harare')::date >= (now() at time zone 'Africa/Harare')::date - 1
    )
  ) then
    -- The app looks for this message.
    raise exception 'guest_still_inside';
  end if;
  return new;
end;
$$;
