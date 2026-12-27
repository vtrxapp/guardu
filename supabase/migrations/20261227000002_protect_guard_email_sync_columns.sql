-- "update own profile" lets everyone update their own row, and the trigger
-- behind it only pinned down role, estate_id and house_id. That left the
-- three columns updateGuard (src/lib/update-guard.ts) relies on writable by
-- the guard they describe: they could release a lock a manager's save was
-- still holding, or clear the flag that says their login email and their
-- profile disagree (CodeRabbit finding on PR #15).
--
-- Same rule as house_id: only a manager editing someone else. While a row
-- is flagged its email is covered too, because the next edit sends that
-- email to Auth to finish the interrupted change - a guard must not be able
-- to swap in a different one first.
create or replace function private.protect_profile_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.role() = 'service_role' then
    return new;
  end if;

  if new.role is distinct from old.role then
    raise exception 'role cannot be changed this way';
  end if;
  if new.estate_id is distinct from old.estate_id then
    raise exception 'estate_id cannot be changed this way';
  end if;
  if new.house_id is distinct from old.house_id then
    if not (private.current_role() = 'manager' and old.id <> auth.uid()) then
      raise exception 'house_id can only be changed by a manager editing someone else''s profile';
    end if;
  end if;
  if new.email_change_locked_at is distinct from old.email_change_locked_at
    or new.email_sync_broken is distinct from old.email_sync_broken
    or new.email_sync_auth_token is distinct from old.email_sync_auth_token
    or (old.email_sync_broken and new.email is distinct from old.email)
  then
    if not (private.current_role() = 'manager' and old.id <> auth.uid()) then
      raise exception 'the login email lock can only be changed by a manager editing someone else''s profile';
    end if;
  end if;

  return new;
end;
$$;
