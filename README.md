# Vaultex

An estate visitor access system for gated estates in Zimbabwe. Residents create
a visitor pass and send the visitor a 6-digit code on WhatsApp. At the gate, a
guard types the code (or scans a QR code) and the app says if it is valid. The
estate manager sees a log of every visit.

Version 1 is complete: project setup, the database tables, login, the
three roles, the resident flow for creating a visitor pass (code, QR
code, WhatsApp message), the guard flow for checking a code at the gate,
the manager's dashboard, visit log, resident/guard management and
blocked list, and installing the app on a phone.

## Jargon, explained once

- **Repo / repository**: the folder of code tracked by git, hosted on GitHub.
- **Supabase**: a hosted Postgres database plus a ready-made login system
  (called "Auth"). We use it instead of building our own database server.
- **Migration**: a saved SQL file that sets up or changes database tables.
  Keeping these in `supabase/migrations/` means anyone can rebuild the exact
  same database structure from scratch.
- **RLS (Row Level Security)**: a Postgres feature that blocks a database
  query from returning rows it shouldn't. This is what stops one estate from
  ever seeing another estate's data, even if there were a bug in the app.
- **PWA (Progressive Web App)**: a website that can be "installed" on a
  phone's home screen like a normal app. Coming in milestone 5.
- **Vercel**: the hosting service that runs this Next.js app on the internet.

## What is already set up

- A Supabase project called `guardu`, with the database tables and RLS
  policies in `supabase/migrations/`.
- A demo estate, **Borrowdale Brooke Estate**, with 5 houses and 6 people
  (seeded by `supabase/seed.sql`). Everyone's password is `GuarduDemo#1`.

| Role     | Email                              | What you'll see       |
|----------|-------------------------------------|------------------------|
| Manager  | manager@borrowdalebrooke.test       | Manager home screen    |
| Guard    | guard1@borrowdalebrooke.test        | Guard home screen      |
| Guard    | guard2@borrowdalebrooke.test        | Guard home screen      |
| Resident | resident1@borrowdalebrooke.test     | Resident home screen   |
| Resident | resident2@borrowdalebrooke.test     | Resident home screen   |
| Resident | resident3@borrowdalebrooke.test     | Resident home screen   |

These are test accounts for development only, not real people.

## Running it on your own computer

You need [Node.js](https://nodejs.org) 20 or newer installed.

1. Clone the repo and install packages:

   ```bash
   git clone https://github.com/vtrxapp/guardu.git
   cd guardu
   npm install
   ```

2. Copy `.env.example` to `.env.local` and fill in the values from your
   Supabase project (**Settings > Data API** for the URL, **Settings > API
   Keys** for the publishable key and, under "Secret keys", the
   `service_role` key):

   ```bash
   cp .env.example .env.local
   ```

   The service role key is only needed for the manager's "add a resident"
   and "add a guard" features; everything else works without it.

3. Start the app:

   ```bash
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000) and sign in with one
   of the demo accounts above.

## Setting up your own Supabase project (if you want a fresh one)

1. Go to [supabase.com](https://supabase.com), sign in, and click **New
   project**. Pick any name and region, and wait a minute or two for it to
   finish setting up.
2. Open the SQL editor (left sidebar) and run each file in
   `supabase/migrations/` in order (oldest first, by the numbers at the
   start of the filename).
3. Still in the SQL editor, run `supabase/seed.sql` to create the demo
   estate and test accounts.
4. Go to **Settings > Data API** and copy the **Project URL**.
5. Go to **Settings > API Keys** and copy the **publishable key** (it starts
   with `sb_publishable_`) and, under "Secret keys", the **service_role**
   key. Keep the service role key private: it bypasses every security rule
   in the database.
6. Put both values into `.env.local` as shown in `.env.example`.

## Running the tests

```bash
npm test
```

This runs `tests/rls.test.ts`, which proves that Row Level Security really
works: it signs in as a manager of one estate and checks they can never read
another estate's name, houses, or people, even when asking for them by their
exact ID.

## Project layout

```
src/app/(app)/       The app's pages, grouped by role (login, resident/, guard/, manager/)
src/app/(site)/      The public website
src/lib/supabase/    Supabase client setup (browser, server, admin, session refresh)
src/lib/auth.ts       Helper that loads the signed-in person's role and estate
src/lib/manager-people.ts  Shared add/remove-account logic for residents and guards
src/components/      Shared UI pieces
supabase/migrations/ Database schema, in the order it was built
supabase/seed.sql    Demo estate and test accounts
tests/               Automated tests
```

## Deploying

This app deploys to Vercel from the `vtrxapp/guardu` GitHub repo. Vercel is
configured with the same environment variables as `.env.local` above.

## Resident flow (milestone 2)

A resident signs in, taps **Invite a visitor**, fills in the visitor's name,
WhatsApp number, optional vehicle plate, whether it's a one-visit or
recurring pass, the date(s), and the arrival window. Vaultex then:

1. Generates a random 6-digit code, checked against the estate's other
   active passes so it can never clash.
2. Shows the code as large text and as a QR code (the guard flow in
   milestone 3 will accept either).
3. Builds a plain-English WhatsApp message with the code and visit details,
   and opens it in the resident's own WhatsApp via a `wa.me` link, with the
   message already typed in. The resident reviews it and taps send
   themselves; nothing is sent automatically.

Back on the resident's home screen, every pass shows a status: **Upcoming**,
**Active**, **Expired**, **Used**, or **Cancelled**. Expired is worked out
live from today's date in Harare, not stored, so nothing needs a background
job to flip passes over at midnight. A resident can cancel any pass that
hasn't happened yet.

All of this is validated on the server (`src/app/(app)/resident/new/actions.ts`),
not only in the browser: the visitor's WhatsApp number must be a real
number, either a Zimbabwe mobile number (`077...` or `+263...`) or any
other country's international number (a visitor might use a foreign
WhatsApp number), dates can't be in the past, a recurring pass must have
at least one
day picked, and so on.

## Guard flow (milestone 3)

A guard signs in to a gate screen with a large number keypad (type a code
or tap **Scan QR** to use the camera instead). Checking a code is two
steps:

1. The code is checked straight away. A wrong code shows a clear reason
   (not found, expired, not yet valid, already used, cancelled, or
   blocked) and is logged as denied immediately, which also counts
   towards a 10-wrong-tries-per-minute limit per guard, so someone cannot
   sit at the gate guessing codes. A correct code shows a green "Access
   approved" screen with the visitor's name, house, plate and valid time,
   but nothing is logged yet.
2. The guard still has to decide: **Let in and log entry** writes the
   actual log entry and, for a one-visit pass, marks it used so it can
   never be used again. **Deny entry** logs a denial instead, even though
   the code itself was valid (the guard might recognise a problem the
   code can't).

If a visitor has no code, **No code? Call resident** looks up the house
and shows the resident's phone number as a tap-to-call link.

All of the pass rules (valid, expired, not yet valid, used, cancelled,
recurring on the wrong day, blocked, rate limited) live in
`src/lib/gate-check.ts`, kept deliberately separate from any database
code so each rule has its own unit test in `tests/gate-check.test.ts` and
`tests/blocked.test.ts`.

## Manager dashboard (milestone 4)

A manager signs in to a dashboard showing today's visits (how many let in,
how many denied), with tabs along the top for:

- **Log**: every visit ever logged, filterable by date range and a free
  text search (name, house, code or guard), with a **Download CSV**
  button for the filtered results.
- **Residents**: manage houses (add, remove) and residents (add, edit
  name/phone/house, remove).
- **Guards**: add, edit, and remove guard accounts.
- **Blocked**: block a visitor by name or vehicle plate (or both), with an
  optional reason, and unblock them later.

Adding a resident or guard creates them a real login (email and an
initial password the manager sets), using Supabase's admin API through a
service-role key that only ever runs on the server, never in the
browser. Removing one deletes their login entirely. Editing a person's
own details (not adding or removing them) uses the normal, RLS-protected
connection instead, since no login needs to be created or deleted for
that.

If the service role key is not set, adding or removing a person shows a
plain message explaining that, instead of crashing.

## Installing on a phone and offline behaviour (milestone 5)

Vaultex is a PWA (Progressive Web App): a website that can be "installed"
on a phone's home screen like a normal app, with its own icon, no
browser address bar, and a splash screen.

- **Android (Chrome)**: open the site, tap the menu (three dots), then
  **Add to Home screen** (or **Install app** if Chrome offers it
  directly).
- **iPhone (Safari)**: open the site, tap the Share icon, then **Add to
  Home Screen**. (iOS only supports installing from Safari, not Chrome
  or other browsers.)

With no internet the app shows a "Check your internet" page instead of a
browser error (see the end of this section), and a small banner appears
anywhere in the app while the connection is down. Vaultex does not work
fully offline (checking a code, creating a pass, and the log all need a
connection to Supabase), so this is just a clear explanation, not an
offline mode.

The app also has its own error screen and "page not found" screen,
instead of a blank or default browser error, if something goes wrong or
you follow a broken link.

- **No internet, or very slow internet**: opening or reloading any page shows
  "Check your internet" (or "Your internet is slow" if the page hasn't started
  to answer in 8 seconds). "Try again" shows that it's trying, and the page
  opens by itself when the connection is back. It's one self-contained file,
  `public/offline.html`, that `public/sw.js` keeps on the phone, so it works
  after the app has been opened once with internet. After changing it, raise
  the number at the top of `sw.js`.

## Design refresh (after v1)

A round of polish on top of the five milestones:

- A consistent, modern look throughout: [lucide-react](https://lucide.dev)
  icons everywhere, a shared `Button` component (20px rounded corners, a
  built-in loading spinner for every form), gradient headers, and a
  proper app icon (desktop browser tabs, desktop "Install app", and
  phone home screens all use it).
- **Saved visitors**: a resident can tick "Remember this visitor for next
  time" when creating a pass, then reuse that visitor's details with one
  tap next time, instead of retyping their name, phone and plate.
- The resident's visitor list is grouped into **Happening now**,
  **Upcoming** and **Past**, each pass shows the actual time a visitor
  arrived (not just the planned window), and the code is shown as a
  large, tap-to-copy chip.
- All dates now read day-month-year (e.g. "2 Dec 2026") and all times
  read in 12-hour am/pm, everywhere a person sees one. (The gate-check
  logic itself still compares 24-hour times internally; only how it's
  *shown* changed.)
- Signing out, and removing a resident's or guard's account, now ask
  "are you sure?" first, since the account one can't be undone.
- **Animated feedback everywhere**: every button that does something
  (signing in, creating a pass, adding a resident, letting a visitor in)
  shows a spinner while it is working, so it is always clear something
  is happening rather than the screen just sitting there. A small
  toast notification slides in to confirm success (signed in, pass
  created, resident added, entry logged, and so on) and fades out on
  its own a few seconds later. Error messages (wrong password, a form
  left blank, a denied entry) animate in too, instead of just appearing.

## Dashboard and navigation refresh

A further round of polish, focused on the manager's dashboard and the feel
of moving between its tabs:

- **The manager dashboard is now an actual dashboard.** Three stat tiles
  (let in today, denied today, total today), an "on duty right now" card,
  and a 7-day allowed/denied chart sit above the visit list, so the whole
  picture is visible without scrolling. "Today's visits" itself shows only
  the 6 most recent and links to "View all" in the Log tab, so a busy day
  doesn't turn the dashboard into a long scroll.
- **Who's on duty**: a guard signing in opens a "shift"; signing out (or
  signing in again, in case they forgot to sign out last time) closes it.
  The dashboard's "on duty right now" card and a badge on each guard's row
  in the Guards tab both read from this, so a manager can see who is
  currently signed in and since when. It is a simple proxy, not a real
  clock-in system: if a guard's phone dies or the app is closed without
  signing out, they keep showing as on duty until their next sign-in.
- **Switching tabs now shows an immediate response.** Tapping Dashboard,
  Log, Residents, Guards or Blocked instantly presses in and, if the next
  page takes a moment, shows a loading indicator in that tab and a
  skeleton in place of the content, instead of appearing to do nothing.
- **Log filters now read day-month-year** ("2 Nov 2026") instead of
  whatever format the browser's own date picker happens to show, while
  still using the native date picker underneath. The same fix applies to
  the dates on the "new visitor pass" form.
- **A time-aware welcome**: every role's header now reads "Good morning",
  "Good afternoon" or "Good evening" (Harare time) followed by the
  person's name, in italics, instead of just stating their name.

## Rebrand to Vaultex, and actually fixing the lag

- **The app is now called Vaultex.** The name, icons (then a checkmark
  on a navy background; see "The Gate brand" for the current ones), and the wordmark on the sign-in screen all use
  the new branding. The GitHub repo and Supabase project keep their
  original `guardu` names, since renaming those is a separate,
  infrastructure-level decision.
- **Loading indicator**: every spinner in the app (buttons, the manager's
  tab bar, the guard's "Checking...") is now three pulsing dots, the same
  style Claude Code uses, instead of a spinning ring.
- **The sign-in button now cycles through a few short status messages**
  ("Signing in...", "Checking your details...", "Almost there...") while
  it waits, instead of showing one static label the whole time.
- **The tab-switching lag had a real, measurable cause, not just a
  missing animation.** Vercel was running this app's server functions in
  `iad1` (Virginia, USA), while the database (Supabase) lives in
  `eu-west-1` (Ireland). Every page sends at least one request to the
  database, so every navigation was paying for a round trip across the
  Atlantic, twice over. Measured before the fix: 1.3 to 2.3 seconds per
  tab switch. The fix is one line in `vercel.json` pinning the app's
  functions to `dub1` (Dublin), the closest Vercel region to Ireland, so
  that round trip becomes a same-city hop instead of a transatlantic one.

## Bug fixes, guard and resident improvements, passwords

- **Fixed a real bug**: signing in showed the "Signed in successfully"
  toast twice. It redirected to `/`, which immediately redirected again to
  your role's page, carrying the same toast through both hops. Signing in
  now goes straight to your role's page in one hop.
- **The visitor never actually got the QR code.** WhatsApp's "click to
  chat" link can only prefill text, so the message a resident sends only
  ever contained the 6-digit code, never the QR image, making the guard's
  "Scan QR" option effectively unusable. The pass page now has a
  **Share QR code** button that uses the phone's own share sheet to send
  the actual QR image through WhatsApp, Messages, or anything else (or
  just downloads it, on a browser with no share sheet).
- **Clarified the "no code" flow at the gate**: there is no way to read a
  code over to the app by phone keypad. The guard calls the resident,
  asks them to read out the visitor's 6-digit code, then taps
  **"Got the code, enter it now"** to go back to the keypad and type it
  in. This is now spelled out on screen instead of being left to guess.
- **A guard can now see their own shift's log** ("My shift log" from the
  gate screen): every code they've personally checked since they signed
  in (or, once their shift has ended, their last shift), without needing
  to ask the manager.
- **The resident's visitor list now has a search box and status tabs**
  (All, Active, Upcoming, Used, Expired, Cancelled), on top of the
  existing "Happening now / Upcoming / Past" grouping (which still shows
  on the "All" tab with no search text typed in).
- **Everyone can change their own password** from a new Settings page
  (the gear icon next to Sign out), without needing the manager to do it.
- **Forgot password**: the sign-in screen has a "Forgot password?" link
  that emails a reset link (Supabase's own built-in email sending, no
  extra service). **One manual step is needed for this to work**: in the
  Supabase dashboard, go to Authentication → URL Configuration →
  Redirect URLs, and add:
  - `https://vaultexapp.vercel.app/auth/confirm` (the app)
  - `https://guardu-iqhm.vercel.app/auth/confirm` (the app's first address)
  - `http://localhost:3000/auth/confirm` (if you run it locally)

  Without this, Supabase will refuse the reset link and the email won't
  arrive. Supabase's own email sending is rate-limited (meant for
  getting started, not high volume) — if that becomes a problem, Supabase's
  docs explain how to connect a custom SMTP provider instead.

## The Gate brand

- **New logo**: two gate leaves swinging open, with the V in the space
  between them. One leaf is white and the other lime, and so is the name:
  "vaul" white, "tex" lime. Lime can't be read on a light background, so there
  the logo sits on a dark badge. Screens use `src/components/logo.tsx`; the app
  icons are in `public/icons`. `public/brand/wordmark.png` is only used by the
  password-reset email, because email apps can't show SVG pictures.
  On dark backgrounds the second half of the name is lime. On light ones it
  stays ink, because lime can't be read there.
- **Moving logo**: `src/components/logo.tsx` draws it in pieces, and "the
  logo" in `src/app/globals.css` opens the gate and brings the name out. It's
  used on the website and the sign-in pages, and keeps still for anyone whose
  device asks for less movement.
- **New colours**: near-black ink, warm stone and signal lime. Lime means
  "go", so it is only used for approvals and the main button on a screen,
  always with ink text. The colours live at the top of `src/app/globals.css`.
- **New typefaces**: Onest for everything, Geist Mono for access codes.
- **Light and dark**: each person picks Light, Dark or My device in Settings,
  or taps the sun or moon at the top. The choice is kept on that device
  (`src/lib/theme.ts`). Every colour is named for its job, such as `card` or
  `well`, and the dark theme gives those names other values. So use the names
  in new screens, never `bg-white`. Lime passes, the gate's green and red
  answers, the demo and the website look the same in both (`always-light`).
  Phones older than iOS 16.2 always get the light theme.

## The new gate screen

- **Everything on one screen**: on a tablet held sideways the answer is on
  the left and the keypad stays on the right. On a phone, or a tablet held
  upright, the answer takes over the screen instead.
- **Arriving / Leaving switch**: entry and exit codes use the same keypad.
- **Lime means let them in, red means don't**, always with words and an icon
  as well. After a refusal the guard can type the next code straight away.
  While an approved visitor is waiting, the keypad is locked until the guard
  confirms or refuses, so nobody goes through without being logged.
- **Arrival times** show with every answer, and whether the visitor is early
  or late. Up to half an hour either side of the agreed times is let through;
  beyond that the resident can change the times from their phone.
- **Inside** lists everyone who hasn't left, longest there first, with a button
  to ring the resident. Visitors leave when they like, and nobody is ever signed
  out automatically: a guard does it, with an exit code or with "They've left"
  when there is no code. If a resident says a visitor has already gone, that
  shows here and, for an hour, on the gate screen.
- **The same person can't be let in twice.** If they're still down as inside,
  the guard is told, and can say they had left first.
- **Tabs** for the gate, who is inside, the shift log and the schedule are
  always at the top. The guard's last few checks show under the prompt.
- **An exit code can no longer be used to come in.** It used to be accepted
  as a valid entry code.

## The new resident screens

- **Home** opens on the next visitor due, with their code and a Send button
  that goes straight to WhatsApp. Below it: people to invite again in one tap,
  and everyone Expected, Inside or Past.
- **Inside** means a guard let them in and nobody has logged them leaving,
  however long ago that was. Visits agreed by phone, and older ones, only count
  from today and yesterday, because their exits often weren't logged.
- **Invite a visitor** is one screen: who, when (Today, Tomorrow, Pick day or
  Repeat), and the time frame they'll arrive in. There is no leaving time. It
  says back in plain words what the pass
  will do before it's created, and keeps what was typed if something is wrong.
- **The pass** has its own screen with the QR code, the code to copy, Send on
  WhatsApp, Change visit and Cancel. For someone inside, it makes and
  sends their exit code. "They've already left" is for a visitor who went some
  other way, like in the resident's car.
- **One code per guest**: while a visitor is inside, the resident who invited
  them can't make them another entry code until they've left. A visitor is known
  by their phone number, and the database enforces it as well as the screen.
- **All visitors** (the people icon) has the search and every status filter.
- The words and dates a resident sees come from `src/lib/visitors.ts`, which
  has its own tests.

## The new manager screens, sign-in and settings

- **Overview** answers four things at a glance: who is inside, how many
  arrived, how many were turned away, and which coming shifts have nobody
  down for them. The switch at the top changes the period, and each number
  leads to the entries or shifts behind it.
- **Visitor log** searches as you type and filters by status and dates.
  Download gives a spreadsheet of everything that matches. Supabase hands
  back at most 1,000 rows at a time, so `src/lib/fetch-all.ts` keeps asking
  until it has them all.
- **Duty schedule** is a week board: day over night, with gaps showing as
  "Assign". Tap a name to move, cancel or remove that shift.
- **Households** shows each house with who lives there, how many, and the main
  contact. The numbers are counted from the residents themselves. Search by
  house or name, or show only empty houses or those with 1, 2, 3 or 4 and more.
  A resident can be moved to another house, and their visitors go with them.
- **People are deactivated, not removed.** They can't sign in and their passes
  stop, but the history still says who they were. Someone with no history can
  then be deleted for good.
- **Guards** and the **Blocked list** each have one search and one Add button,
  which opens a panel at the side. Removing anything asks first.
- On a phone the sidebar becomes a menu.
- If something can't be loaded, the page says so and offers to try again. It
  never shows an empty list instead.
- **Settings** is one page for all three roles. **Sign in**, forgot password
  and new password share one frame, `src/components/auth-shell.tsx`.
- Pop-ups and side panels are all built on `src/components/modal.tsx`, and
  form boxes on `src/components/form-fields.tsx`.

## The public website

One project, two addresses:

- **https://vaultexplatform.vercel.app** is the website, for anyone.
- **https://vaultexapp.vercel.app** is the app, and opens at sign-in.

Each sends you to the other for a page that belongs there. The app's first
address, https://guardu-iqhm.vercel.app, still works for phones that installed it
there. A preview, or your own computer, has both at one address: the website until
you sign in, then the app. The addresses and these rules are in
`src/lib/addresses.ts`; change them there if you buy a domain, and add the new one
in Vercel (Settings, Domains) and in Supabase (see "Forgot password" above).

- **Pages**: the homepage, Request a demo, Contact, Privacy and Terms, all in
  `src/app/(site)`, and the demo anyone can try, in `src/app/demo`.
- **Where requests go**: the `enquiries` table. In Supabase, open Table Editor,
  then `enquiries`. Only the website's own server can add rows; nobody can
  reach the table from outside. It accepts at most 200 in 24 hours, and 20 from any
  one internet connection, to stop junk filling the table.
  No email is sent when one arrives, so check the table.
- **Things to fill in**: `src/lib/site.ts` holds the public WhatsApp number and
  email, social links, and quotes from real customers. Anything empty stays
  hidden. The privacy policy and terms say "This is a draft" until a lawyer has
  checked them and `LEGAL_PAGES_CHECKED` is set to `true`.
- **Older phones**: the website and app work from Safari 15.4 (iPhones on
  iOS 15.4 and later). `browserslist` in `package.json` is what makes that so;
  Next.js on its own would only go back to 16.4.
- **The model estate**: the pictures come from `design/estate-model.py`, which
  explains at the top how to draw them again. `design/brand-colours.py` then puts
  them into the brand's lime and ink. The website uses the same theme colours as
  the app, from the top of `src/app/globals.css`.

## Project status

All five milestones from the original plan are done, plus the design
refresh above. Ideas for a future version (not built): payments, the
official WhatsApp Business API, SMS sending, number plate recognition
cameras, physical gate barrier integration, guard on-duty status, and a
manager who oversees more than one estate.
