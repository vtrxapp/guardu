-- Two gaps in the daily limit on enquiries (CodeRabbit findings on PR #16).
--
-- One sender could use up all 200 and shut the form for everyone else: rows
-- could be added straight through the API, where nothing says who is asking.
-- Only the website's own server adds them now (sendEnquiry, with the service
-- role key), and it says which connection each came from, so one connection
-- can be held to a share of the day. 20 because a phone network can put many
-- people behind one address.
drop policy "anyone can send an enquiry" on public.enquiries;
revoke all on public.enquiries from anon, authenticated;
-- Taking away a whole-table right leaves rights given column by column.
revoke insert (kind, name, estate, contact, homes, message) on public.enquiries from anon, authenticated;

-- A keyed hash of the address, never the address (src/lib/enquiry-sender.ts).
alter table public.enquiries
  add column sender text not null default 'unknown' check (char_length(sender) between 1 and 64);

-- And two sent at the same moment couldn't see each other, so both could
-- take the last place. Each now waits its turn: the lock lasts until the one
-- before has been saved.
create or replace function private.limit_enquiries()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  from_everyone int;
  from_sender int;
begin
  perform pg_advisory_xact_lock(hashtext('public.enquiries daily limit'));

  select count(*), count(*) filter (where sender = new.sender)
    into from_everyone, from_sender
    from public.enquiries
    where created_at > now() - interval '1 day';

  if from_everyone >= 200 or from_sender >= 20 then
    raise exception 'too many enquiries today' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
