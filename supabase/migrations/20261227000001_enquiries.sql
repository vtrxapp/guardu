-- Demo requests and questions sent from the public website.
--
-- Anyone may add one; nobody can read, change or delete them through the
-- API, signed in or not. They're read in the Supabase table editor.
create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('demo', 'question')),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  estate text check (char_length(estate) <= 150),
  contact text not null check (char_length(btrim(contact)) between 3 and 150),
  homes text check (char_length(homes) <= 60),
  message text check (char_length(message) <= 2000),
  constraint demo_names_an_estate check (kind <> 'demo' or char_length(btrim(coalesce(estate, ''))) > 0),
  constraint question_has_a_message check (kind <> 'question' or char_length(btrim(coalesce(message, ''))) > 0)
);

create index enquiries_created_at_idx on public.enquiries (created_at);

alter table public.enquiries enable row level security;

-- Only the columns the form fills in, so nobody can pick their own id or date.
revoke all on public.enquiries from anon, authenticated;
grant insert (kind, name, estate, contact, homes, message) on public.enquiries to anon, authenticated;

create policy "anyone can send an enquiry"
  on public.enquiries for insert
  to anon, authenticated
  with check (btrim(name) <> '' and btrim(contact) <> '');

-- The form is open to the whole internet, so a script could otherwise fill
-- the database. 200 a day is far more than real people will ever send.
create function private.limit_enquiries()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.enquiries where created_at > now() - interval '1 day') >= 200 then
    raise exception 'too many enquiries today' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke execute on function private.limit_enquiries() from public, anon, authenticated;

create trigger limit_enquiries
  before insert on public.enquiries
  for each row execute function private.limit_enquiries();
