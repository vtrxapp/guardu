import { isAuthApiError } from "@supabase/supabase-js";
import type { createAdminClient } from "@/lib/supabase/admin";
import type { createClient } from "@/lib/supabase/server";
import { normalizePhone } from "@/lib/phone";
import { friendlyAdminError } from "@/lib/manager-people";

// Extracted out of the "use server" actions.ts so it can be called directly
// from a test with a real (RLS-scoped) Supabase client and a controlled Auth
// stub, instead of only through the exported action - which needs a live
// Next.js request scope (requireManager()/createClient() both end up calling
// next/headers's cookies()) that a plain test has no way to provide
// (CodeRabbit ask on PR #13). requireManager() itself stays mandatory in the
// exported updateGuard action in actions.ts, not here - this module never
// checks authorization, it only ever runs with a manager profile its caller
// has already authenticated and authorized.
//
// supabase and createAdminClientFn are accepted as parameters rather than
// constructed here (unlike the rest of this codebase's actions, which build
// their own clients directly) specifically so a test can substitute a real,
// already-signed-in RLS client for the first and a stub for the second -
// this function's lock/write/reconcile logic is real Postgres compare-and-
// swap behavior worth testing against the genuine thing, while the Auth
// outcome is the one part worth controlling precisely.

export type UpdateGuardInput = { fullName: string; email: string; phone: string };
type UpdateGuardFieldErrors = Partial<Record<"fullName" | "email" | "phone", string>>;
export type UpdateGuardResult = { ok: true } | { ok: false; fieldErrors?: UpdateGuardFieldErrors; message?: string };

// The only field updateGuardForManager actually reads off the caller's
// already-authorized manager profile - deliberately narrower than the full
// Profile type in @/lib/auth so a test can supply just this value instead of
// fabricating every unrelated profile field.
export type UpdateGuardManager = { estate_id: string };

type SupabaseClientLike = Awaited<ReturnType<typeof createClient>>;

// How long updateGuard's per-guard lock (below) is honored before a second
// request is allowed to reclaim it - long enough for a normal save (one or
// two network round trips) to finish, short enough that a crashed request
// can't lock a guard out for good. Only ever gates a row that ISN'T already
// flagged broken (see the lock-acquisition query below, which excludes
// those) - a broken row can only be freed by recoverBrokenGuard
// clearing it, which uses its own, longer threshold just below.
const EMAIL_LOCK_STALE_MS = 30_000;

// How stale a broken row's lock must be before reconciliation trusts an
// Auth/profile match as proof the lock-holder's own Auth call is done,
// rather than a coincidence that call could still land after, clobbering
// whatever a newer edit writes in between (CodeRabbit finding on PR #13:
// the stale request's eventual Auth write surviving past a reconciliation
// that only matched by coincidence, then overwriting a later edit's Auth
// update after the fact). Deliberately far longer than EMAIL_LOCK_STALE_MS
// above - that one only has to outlast a normal save, this one is reaching
// for "long enough that the stale request's Auth call can no longer land
// late."
//
// That reach is only partial, and worth being honest about: a value well
// past any realistic function-execution ceiling rules out the request never
// having issued its Auth call at all (every serverless platform kills a
// stalled invocation eventually, and a call that was never sent can never
// still arrive). It does NOT bound a call that WAS already sent before that
// - once Supabase has received it, how long Supabase itself takes to apply
// it is no longer something this process's lifetime has any say over, and
// this integration has no way to ask "did that submitted request actually
// land yet" (CodeRabbit finding on PR #13). In practice that gap means an
// unusually slow single-row admin update on Supabase's own side, well past
// this threshold - which, if it's ever really happening, is a Supabase-side
// problem a lot bigger than this one guard's email flag. This threshold is
// chosen to make the always-reachable "never even sent" case fully safe,
// not to claim the rarer "sent but Supabase is slow" case is closed too.
const EMAIL_SYNC_SELF_HEAL_STALE_MS = 3 * 60_000;

// Whether Auth looked at a request and turned it down, which is the only
// proof that an email change never landed.
//
// isAuthApiError alone isn't the right boundary: the SDK wraps ANY
// response it can parse as JSON into AuthApiError once the status isn't
// one of its specific retryable codes (500-504, 520-530) - a JSON 507,
// for instance, comes through as AuthApiError too, even though a 5xx is
// still just as ambiguous about server-side completion as a timeout
// (CodeRabbit finding on PR #13). Only a 4xx - the server looked at the
// request and rejected it outright - is a real "never landed" signal.
function isDefiniteRejection(error: Error): boolean {
  return isAuthApiError(error) && error.status < 500;
}

// The row as it looks when no edit is under way and nothing needs checking.
const UNLOCKED = { email_change_locked_at: null, email_sync_broken: false, email_sync_auth_token: null };

export async function updateGuardForManager(
  manager: UpdateGuardManager,
  supabase: SupabaseClientLike,
  createAdminClientFn: typeof createAdminClient,
  profileId: string,
  input: UpdateGuardInput,
): Promise<UpdateGuardResult> {
  const fullName = input.fullName.trim();
  const newEmail = input.email.trim().toLowerCase();
  const rawPhone = input.phone.trim();

  const fieldErrors: UpdateGuardFieldErrors = {};
  if (!fullName) fieldErrors.fullName = "Enter the guard's name.";
  if (!newEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
    fieldErrors.email = "Enter a valid email address.";
  }
  const phone = rawPhone ? normalizePhone(rawPhone) : null;
  if (rawPhone && !phone) fieldErrors.phone = "Enter a valid phone number.";
  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, fieldErrors };
  }

  const lockToken = new Date().toISOString();

  // Retries a few times before giving up - this is what clears
  // email_sync_broken after a save, so a transient blip on this one bookkeeping
  // write shouldn't be able to leave an otherwise-healthy guard stuck
  // needing support (CodeRabbit finding on PR #13). Every caller's
  // user-facing result already depends only on whether the guard's actual
  // data saved correctly, not on this write, so none of them need to branch
  // on the outcome - but they do all await it, so each retry gets a chance
  // before the request ends.
  //
  // Fenced by lockToken (see the lock below): if this request stalled long enough
  // for another one to reclaim the lock, this becomes a no-op instead of
  // clearing a lock and flag that now belong to that other request.
  //
  // `finishing` is saved in the same write, so an edit is completed and
  // unlocked together or not at all.
  //
  // "lost" means this request's token was no longer the current lock, so
  // another edit may have completed meanwhile (CodeRabbit finding on PR
  // #13). "unknown" means every attempt errored - a run of blips talking to
  // our own database, which says nothing about who holds the lock.
  const releaseLock = async (
    finishing: { full_name?: string; phone?: string | null } = {},
  ): Promise<"released" | "lost" | "unknown"> => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data, error } = await supabase
        .from("profiles")
        .update({ ...finishing, ...UNLOCKED })
        .eq("id", profileId)
        .eq("email_change_locked_at", lockToken)
        .select("id");
      if (!error) return data.length > 0 ? "released" : "lost";
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 150));
    }
    return "unknown";
  };

  // Unconditionally marks this guard as needing attention, claiming the
  // lock with a brand-new token in the same write. Used whenever this
  // request reaches an outcome it can no longer safely resolve on its own
  // - the Auth call has either committed or might have, and this request
  // can no longer be sure it's the one that gets to decide what the row
  // should look like.
  //
  // Claiming a fresh token here, not just setting the flag, is what makes
  // this survive a second race CodeRabbit found on top of the first: if
  // this only set email_sync_broken, a legitimate request that's already
  // mid-flight and about to call its own (correctly token-fenced)
  // releaseLock() would still find its own token intact and silently clear
  // this flag right back to false as part of that same write - erasing the
  // exact signal this was trying to leave behind, with its own fencing
  // doing nothing to stop it, because releaseLock() was never told this
  // flag might now mean something it didn't mean when that request last
  // looked at it (CodeRabbit finding on PR #13). Overwriting the lock
  // column too means that request's fenced release can no longer match.
  //
  // This still isn't airtight - a brand-new, unrelated request acquiring
  // the lock in the narrow window between this request losing its own race
  // and this write landing could have its own fresh token overwritten here
  // too. Given how many independent low-probability events already have to
  // line up to reach this function at all, this is where it's proportionate
  // to stop rather than add another layer to guard a narrower-still window.
  // And if every attempt below errors out, this claims nothing at all -
  // the original race this exists to close reopens exactly as before. That
  // takes 3 consecutive failures of the simplest possible write (by primary
  // key, no fencing), the same bar releaseLock()'s own retry loop above
  // already accepts without trying to tell "lost the lock" apart from "our
  // database is having a bad moment" - treating this one differently would
  // harden one retry loop while leaving its mirror image next to it alone.
  const flagBroken = async (): Promise<void> => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const { error } = await supabase
        .from("profiles")
        .update({ email_sync_broken: true, email_change_locked_at: new Date().toISOString() })
        .eq("id", profileId)
        .eq("estate_id", manager.estate_id)
        .eq("role", "guard");
      if (!error) return;
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 150));
    }
  };

  // The only way email_sync_broken can get stuck forever is releaseLock()
  // itself failing on every retry right after a real email change -
  // CodeRabbit flagged that residual case even with the retries below.
  // Rather than retry releaseLock even more and still leave a gap, this
  // checks Auth directly when a broken row is hit: if Auth's email already
  // matches what profiles shows, the row was never actually desynced (or a
  // prior revert already fixed it) - it just never got marked clean. Self-heal
  // in that case instead of sending every future edit to "contact support"
  // forever.
  //
  // observedLockToken is whatever email_change_locked_at held at the exact
  // read this is validating against Auth. The clear-write below is fenced by
  // that value (and by email), not just "id + broken=true": between that
  // read and this write actually running, a brand new request can
  // legitimately acquire the now-free-looking lock and set broken=true again
  // with its own token. Fencing on the observed state turns that case into a
  // no-op instead of clearing a different, newer edit's lock and flag out
  // from under it (CodeRabbit finding on PR #13).
  // A lock younger than the stale threshold may still belong to a request
  // that's genuinely still running, not one that crashed - it can be slow
  // rather than dead, and will eventually still make its own Auth call.
  // Nothing server-side can tell those two apart before the threshold
  // passes (CodeRabbit finding on PR #13). Uses the longer,
  // self-heal-specific threshold above, not EMAIL_LOCK_STALE_MS - both of
  // this function's call sites are about trusting a broken row's
  // reconciliation, not about freeing an ordinary lock for reuse.
  const isLockFresh = (lockIso: string | null): boolean =>
    lockIso !== null && new Date(lockIso).getTime() >= Date.now() - EMAIL_SYNC_SELF_HEAL_STALE_MS;

  // When Auth does NOT hold that attempt, it was abandoned part-way: most
  // simply, the profile write landed, its response and both re-reads were
  // lost, and Auth was never called at all (CodeRabbit finding on PR #15).
  // The row still says which email was being saved, so the attempt can be
  // finished rather than left for support: claim the row under this
  // request's own token and send Auth that same email again. If the
  // abandoned attempt's own call were somehow still on its way, it carries
  // the same email, so arriving late changes nothing. The flag only ever
  // clears once Auth has answered, never because the lock is merely old.
  const recoverBrokenGuard = async (
    profileEmail: string,
    observedLockToken: string | null,
    observedAuthToken: string | null,
  ): Promise<"in-sync" | "put-back" | "waiting" | "stuck"> => {
    if (isLockFresh(observedLockToken)) {
      // Auth and the profile matching right now doesn't prove the request
      // holding this lock is done - it may still be about to make its own
      // Auth call with a since-stale intent. Only treat a lock old enough
      // to already be reclaimable below as abandoned (CodeRabbit finding
      // on PR #13).
      return "waiting";
    }
    let reconcileAdmin: ReturnType<typeof createAdminClientFn>;
    try {
      reconcileAdmin = createAdminClientFn();
    } catch {
      return "stuck";
    }
    const { data, error } = await reconcileAdmin.auth.admin.getUserById(profileId);
    const authEmail = data?.user?.email;
    if (error || !authEmail) return "stuck";

    // Every write below is fenced by the row exactly as it was observed.
    const updateObserved = (values: Record<string, unknown>) => {
      const query = supabase
        .from("profiles")
        .update(values)
        .eq("id", profileId)
        .eq("estate_id", manager.estate_id)
        .eq("role", "guard")
        .eq("email", profileEmail)
        .eq("email_sync_broken", true);
      return (
        observedLockToken === null
          ? query.is("email_change_locked_at", null)
          : query.eq("email_change_locked_at", observedLockToken)
      ).select("id");
    };

    if (
      authEmail.toLowerCase() === profileEmail.toLowerCase() &&
      // The email matching alone isn't proof THIS row's own pending Auth
      // call landed - Auth could already have been sitting on that exact
      // value for an unrelated reason while the real call is still in
      // flight (CodeRabbit finding on PR #13). Requiring Auth's own stamped
      // email_sync_token to match the token this row was broken under (set
      // alongside email_sync_broken, untouched by flagBroken's later
      // relock) ties the match to this specific attempt instead of to
      // whatever email Auth coincidentally happens to hold right now. A
      // null token - this row was never actually marked broken with one,
      // which the normal write path always sets when it sets the flag -
      // never counts as a match either, rather than letting two absent
      // values trivially agree with each other.
      observedAuthToken !== null &&
      data.user.app_metadata?.email_sync_token === observedAuthToken
    ) {
      const { data: clearedRows, error: clearError } = await updateObserved(UNLOCKED);
      return !clearError && clearedRows.length > 0 ? "in-sync" : "waiting";
    }

    const { data: claimedRows, error: claimError } = await updateObserved({
      email_change_locked_at: lockToken,
      email_sync_auth_token: lockToken,
    });
    // Zero rows: another request got here first and is dealing with it.
    if (claimError || claimedRows.length === 0) return "waiting";

    const { error: resendError } = await reconcileAdmin.auth.admin.updateUserById(profileId, {
      email: profileEmail,
      email_confirm: true,
      app_metadata: { email_sync_token: lockToken },
    });
    if (!resendError) {
      if ((await releaseLock()) === "released") return "in-sync";
      await flagBroken();
      return "waiting";
    }
    if (!isDefiniteRejection(resendError)) {
      await flagBroken();
      return "waiting";
    }
    // Auth won't have that email (someone else's by now, say), so the one it
    // still signs this guard in with is the only one that can be right. The
    // email is all there is to put back: the abandoned attempt never got as
    // far as saving its name and phone (see the profile write below).
    const { data: putBackRows, error: putBackError } = await supabase
      .from("profiles")
      .update({ email: authEmail, ...UNLOCKED })
      .eq("id", profileId)
      .eq("email_change_locked_at", lockToken)
      .select("id");
    return !putBackError && putBackRows.length > 0 ? "put-back" : "stuck";
  };

  // Acquire a short-lived per-guard lock and read its current email in the
  // same atomic statement. A plain compare-and-swap on the
  // profiles write isn't enough on its own: two individually-valid edits can
  // each pass it in turn and then each call Auth, and those two Auth calls
  // can still finish in a different order than the profile writes did -
  // this lock is what actually stops a second edit from starting at all
  // until the first one (profile write + Auth call + any compensation) is
  // completely done (CodeRabbit finding on PR #13).
  //
  // This does NOT set email_sync_broken - only the write further down that
  // actually changes the email does that, atomically with the email write
  // itself (see below). Setting it here too would mark every single edit,
  // including a plain phone-only one, as broken from the moment the lock is
  // taken, so any crash before release - not just a real Auth/profiles
  // desync - would permanently block the guard, since a broken row can
  // never be reclaimed through the stale-lock timeout below (CodeRabbit
  // finding on PR #13).
  //
  // lockToken is written as the lock value here and then required on every
  // later write this request makes to the row, releaseLock included.
  // Without that check, a request that stalls past the stale timeout below
  // - a real possibility, not just a crash - can resume after a second
  // request has already reclaimed the lock and silently overwrite that
  // second request's work, or release a lock it no longer owns (CodeRabbit
  // finding on PR #13). Requiring the exact token turns a resumed stale
  // request's writes into no-ops instead.
  const staleThresholdIso = new Date(Date.now() - EMAIL_LOCK_STALE_MS).toISOString();
  const claimLock = () =>
    supabase
      .from("profiles")
      .update({ email_change_locked_at: lockToken })
      .eq("id", profileId)
      .eq("estate_id", manager.estate_id)
      .eq("role", "guard")
      .eq("email_sync_broken", false);
  // A free lock first, then one gone stale. Two plain requests rather than one
  // with an "or": some versions of the data API test an "or" again on the row
  // as it is after the update, so taking the lock would look like losing it.
  let { data: lockedRows, error: lockError } = await claimLock().is("email_change_locked_at", null).select("email");
  if (!lockError && lockedRows?.length === 0) {
    ({ data: lockedRows, error: lockError } = await claimLock()
      .lt("email_change_locked_at", staleThresholdIso)
      .select("email"));
  }

  if (lockError || !lockedRows || lockedRows.length === 0) {
    const { data: existing } = await supabase
      .from("profiles")
      .select("email_sync_broken, email, email_change_locked_at, email_sync_auth_token")
      .eq("id", profileId)
      .eq("estate_id", manager.estate_id)
      .eq("role", "guard")
      .maybeSingle();

    if (!existing) {
      return { ok: false, message: "That guard could not be found." };
    }
    if (existing.email_sync_broken) {
      const outcome = await recoverBrokenGuard(
        existing.email,
        existing.email_change_locked_at,
        existing.email_sync_auth_token,
      );
      if (outcome === "put-back") {
        return {
          ok: false,
          message:
            "This guard's last email change couldn't be finished, so they still sign in with their earlier email. Please check their details and try again.",
        };
      }
      if (outcome === "in-sync") {
        return {
          ok: false,
          message: "That guard's account had a brief sync issue, but it's cleared up now. Please try your change again.",
        };
      }
      // A fresh lock here just means someone else's edit is still
      // genuinely in progress (possibly one still waiting out an ambiguous
      // Auth result above) - the same ordinary case as the plain
      // lock-contention message below, not a stuck guard that needs
      // support (CodeRabbit finding on PR #13).
      if (outcome === "waiting") {
        // Backed by the longer self-heal threshold above, not the ordinary
        // lock-contention one below - genuinely can take a few minutes to
        // resolve itself, not just a moment, so says so rather than
        // undersell the wait.
        return {
          ok: false,
          message:
            "This guard's login email is still being confirmed after an earlier problem. Please wait a few minutes and try again.",
        };
      }
      return {
        ok: false,
        message:
          "This guard's login email couldn't be kept in sync after an earlier problem and needs fixing directly first. Please contact support.",
      };
    }
    return {
      ok: false,
      message: "Another change to this guard is already being saved. Please wait a moment and try again.",
    };
  }

  const currentEmail = lockedRows[0].email as string;
  const emailChanged = newEmail !== currentEmail.toLowerCase();

  // Puts the guard's email back as it was before this edit, for when Auth
  // never took the new one. The lock and the flag go in the same
  // write: cleared separately, a failure in between would leave a guard who
  // is perfectly in sync locked and flagged (CodeRabbit finding on PR #15).
  // Returns false if the row couldn't be put back, which leaves the flag
  // from the profile write below blocking further edits until it's checked.
  const rollBack = async (): Promise<boolean> => {
    const { data, error } = await supabase
      .from("profiles")
      .update({ email: currentEmail, ...UNLOCKED })
      .eq("id", profileId)
      .eq("email_change_locked_at", lockToken)
      .select("id");
    return !error && data.length > 0;
  };

  // email_sync_broken is set true here, atomically with the email write
  // itself, only when this write can actually desync Auth from profiles -
  // never at lock acquisition (see above). That keeps the two in lockstep:
  // either the new email and the broken marker land together, or neither
  // does. Fenced by lockToken too, for the same reason as releaseLock
  // above.
  //
  // email_sync_auth_token records lockToken itself, alongside the flag -
  // the Auth call below (if this request gets that far) stamps the exact
  // same value into Auth's own app_metadata, so reconciliation can later
  // tell a genuine completion of THIS attempt apart from Auth coincidentally
  // already matching for an unrelated reason (CodeRabbit finding on PR
  // #13). flagBroken() never touches this column, so it keeps pointing at
  // this attempt's token even once flagBroken has claimed a fresh lock.
  //
  // When the email is changing, the new name and phone wait until Auth has
  // taken it and are saved by the write that releases the lock. An edit cut
  // off anywhere in between then has nothing but the email to finish or put
  // back, so it can never leave half of itself behind under a reported
  // failure (CodeRabbit finding on PR #15).
  const { data: updatedRows, error: profileError } = await supabase
    .from("profiles")
    .update(
      emailChanged
        ? { email: newEmail, email_sync_broken: true, email_sync_auth_token: lockToken }
        : { full_name: fullName, email: newEmail, phone, email_sync_broken: false, email_sync_auth_token: null },
    )
    .eq("id", profileId)
    .eq("estate_id", manager.estate_id)
    .eq("role", "guard")
    .eq("email_change_locked_at", lockToken)
    .select("id");

  let profileWriteOk = !profileError && !!updatedRows && updatedRows.length > 0;
  let writeOutcomeUnknown = false;

  if (!profileWriteOk && profileError && emailChanged) {
    // profileError alone doesn't prove the write never landed - the
    // response can be lost after it already committed. Re-read directly
    // rather than assume failure: assuming failure here would call
    // releaseLock() and clear email_sync_broken back to false while the
    // email (and that same flag) may have already changed underneath us
    // (CodeRabbit finding on PR #13). The re-read has to confirm we still
    // hold the lock too - otherwise a write that actually landed just
    // before we lost it to another request would misread as "ours
    // succeeded". If the read itself is unavailable after a retry, the
    // outcome stays genuinely unknown rather than falling back to an
    // assumption either way (CodeRabbit finding on PR #13).
    //
    // Compare lock tokens by parsed time, not string equality: PostgREST
    // round-trips a timestamptz with a "+00:00" offset instead of the "Z"
    // suffix toISOString() wrote, so a literal string compare would never
    // match even when it's the exact same instant - verified directly
    // against this project's Supabase instance.
    let resolved = false;
    for (let attempt = 0; attempt < 2 && !resolved; attempt++) {
      const { data: recheck, error: recheckError } = await supabase
        .from("profiles")
        .select("email, email_change_locked_at")
        .eq("id", profileId)
        .maybeSingle();
      if (recheckError || !recheck) continue;
      const stillOwnLock = new Date(recheck.email_change_locked_at ?? 0).getTime() === new Date(lockToken).getTime();
      if (stillOwnLock && recheck.email !== newEmail) {
        // Same gap as the one above, from the other side: still holding
        // our own lock with the old email showing doesn't prove this
        // write failed either - it's exactly what a write still in
        // flight looks like a moment before it lands. Resolving that as
        // failure here would release the lock and clear
        // email_sync_broken the instant it does land moments later, the
        // same silent desync this recheck exists to prevent, just
        // reached by giving up on one read too early instead of not
        // re-reading at all (CodeRabbit finding on PR #13). Keep
        // resolved=false and fall through to the same writeOutcomeUnknown
        // handling below as an outright failed re-read - leaving the lock
        // untouched either lets the original write still land cleanly
        // (with its own email_sync_broken alongside it), or, if it never
        // does, lets the ordinary stale-lock timeout reclaim the row
        // exactly as it would for any other crashed request.
        continue;
      }
      resolved = true;
      profileWriteOk = stillOwnLock && recheck.email === newEmail;
    }
    writeOutcomeUnknown = !resolved;
  }

  if (writeOutcomeUnknown) {
    // Don't touch the lock or the flag either way while the outcome is
    // unknown - releasing it could clear a real desync that did land, same
    // as assuming failure would. Leaving the row alone is safe regardless
    // of what actually happened: if nothing landed, the stale-lock timeout
    // reclaims it like any other crash; if it did land, the next attempt's
    // reconciliation check above resolves it against Auth instead of
    // guessing here.
    return { ok: false, message: "Could not save changes. Please try again." };
  }

  if (!profileWriteOk) {
    await releaseLock();
    return { ok: false, message: "Could not save changes. Please try again." };
  }

  if (!emailChanged) {
    await releaseLock();
    return { ok: true };
  }

  let admin: ReturnType<typeof createAdminClientFn>;
  try {
    admin = createAdminClientFn();
  } catch (err) {
    if (!(await rollBack())) {
      // email_sync_broken is already true from the profile write above -
      // nothing left to do but report it. Leaving the lock held too, rather
      // than releasing it, is what keeps blocking further edits.
      return {
        ok: false,
        message:
          "Could not update that email, and could not undo the profile change either - this guard's details may now be out of sync. Please contact support.",
      };
    }
    return { ok: false, message: friendlyAdminError(err) };
  }

  // Re-verify this request still owns the lock immediately before the one
  // call in this function that isn't fenced at the database layer: Auth
  // has no concept of lockToken, so nothing stops a request that's been
  // sitting here long enough for its lock to be reclaimed (by the stale
  // timeout above, or by reconciliation) from still pushing its own
  // stale newEmail into Auth once it resumes, clobbering whatever a
  // newer request has since written there (CodeRabbit finding on PR
  // #13). This narrows but can't fully close that window - a reclaim
  // landing in the instant between this check and the call below is
  // still possible, just far less likely than across this entire
  // function's runtime.
  const { data: stillOwnedRows, error: ownershipCheckError } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", profileId)
    .eq("email_change_locked_at", lockToken)
    .limit(1);

  if (ownershipCheckError) {
    // A failed read here isn't evidence the lock was lost - it's our own
    // connection that's unreliable right now, and Auth hasn't been touched
    // at all yet. Treating it the same as a confirmed loss below would leave
    // newEmail and email_sync_broken=true committed with nothing to ever
    // clear them: Auth still has the OLD email, so reconciliation's "does
    // Auth already match?" self-heal can never fire, bricking this guard
    // over a transient blip until support intervenes (CodeRabbit finding on
    // PR #13). Use the same token-fenced rollback as the
    // admin-client-creation-failure case above instead - if that UPDATE
    // also matches zero rows, ownership really was lost at the same time,
    // and this falls back to the same "contact support" case that path uses
    // for that outcome.
    if (!(await rollBack())) {
      return {
        ok: false,
        message:
          "Could not save changes, and could not undo the earlier change either - this guard's details may now be out of sync. Please contact support.",
      };
    }
    return { ok: false, message: "Could not save changes. Please try again." };
  }

  if (!stillOwnedRows || stillOwnedRows.length === 0) {
    return {
      ok: false,
      message: "Could not save changes - this guard's record changed while the update was in progress. Please check its current details and try again.",
    };
  }

  // Stamping email_sync_token into app_metadata is what lets reconciliation
  // later tell this exact attempt apart from a coincidental match (see the
  // profile write and recoverBrokenGuard above). Only our own key is
  // sent: Auth merges app_metadata key by key rather than replacing it
  // (UpdateAppMetaData in supabase/auth's internal/models/user.go), so the
  // user's other keys survive. Nothing may be awaited between the ownership
  // check above and this call - that gap is exactly the window the check is
  // there to narrow (CodeRabbit finding on PR #13).
  const { error: emailError } = await admin.auth.admin.updateUserById(profileId, {
    email: newEmail,
    email_confirm: true,
    app_metadata: { email_sync_token: lockToken },
  });

  if (emailError) {
    // Only a definitive rejection from Auth's own API - a real HTTP response
    // such as "already in use" - proves the update never landed, so it's
    // safe to revert. Anything else can follow an update that actually
    // committed server-side; treating every error as a rejection here would
    // revert profiles and release the lock while Auth silently keeps the new
    // email, leaving the row looking healthy with no flag to catch the
    // desync later (CodeRabbit finding on PR #13). Leave the profile write,
    // the lock, and email_sync_broken exactly as they are instead, and let
    // the next attempt's reconciliation check above resolve it against
    // Auth's real state rather than this request guessing.
    if (!isDefiniteRejection(emailError)) {
      // Claim a fresh token alongside the flag here too, not just in the
      // success path below: without it, this early return leaves the row
      // exactly as the ownership check already found it - and if a newer
      // request's reconciliation-then-full-cycle already happened while
      // this ambiguous call was outstanding, "exactly as it was" means a
      // clean-looking lock and flag with nothing to catch this request's
      // own uncertain outcome against it (CodeRabbit finding on PR #13).
      // Safe in the ordinary (non-racing) case too: the flag is already
      // true from the profile write above, and refreshing the lock only
      // extends how long reconciliation leaves this row alone before
      // re-checking it against Auth's real state - it doesn't change what
      // that check finds.
      await flagBroken();
      return {
        ok: false,
        message: "Could not confirm whether that email change was saved. Please try again in a moment.",
      };
    }

    // Auth definitively rejected the email, and the save is all-or-nothing,
    // so put the email back; the new name and phone haven't been written yet
    // (CodeRabbit finding on PR #13). Nothing else can
    // have touched this guard's row meanwhile - email_sync_broken=true (set
    // atomically with that write) blocks any other request from acquiring
    // the lock until this one releases it - fenced by lockToken anyway, for
    // the same reason as every other write in this function.
    if (!(await rollBack())) {
      // email_sync_broken is already true from the profile write above -
      // nothing left to do but report it. Leaving the lock held too, rather
      // than releasing it, is what keeps blocking further edits.
      return {
        ok: false,
        message:
          "Could not save changes, and could not undo the email change either - this guard's login email may now differ from what's shown here. Please contact support.",
      };
    }

    const message = emailError.message.toLowerCase().includes("already")
      ? "That email is already in use."
      : "Could not update that email. Please try again.";
    return { ok: false, fieldErrors: { email: message } };
  }

  const released = await releaseLock({ full_name: fullName, phone });
  if (released === "unknown") {
    // Usually the flag from the profile write is still set, and the next
    // edit's recovery clears it. But not knowing includes the case below: a
    // newer edit may have finished and left the row looking clean, so say
    // so again rather than assume (CodeRabbit finding on PR #15).
    await flagBroken();
    return {
      ok: false,
      message:
        "The new email was saved, but the name and phone number may not have been. Please wait a few minutes, check them and try again.",
    };
  }
  if (released === "lost") {
    // The Auth call above just succeeded, but our own lock was already
    // gone by the time we went to release it, even though the check right
    // before that call had just confirmed we still held it - meaning a
    // newer edit may have fully completed in the brief gap between that
    // check and the call itself, and the update that just landed could be
    // this request's stale value overwriting that edit's (CodeRabbit
    // finding on PR #13). An Auth call that already committed can't be
    // undone, and this request no longer safely owns the row to revert
    // anything on it either - so flag it instead of reporting success, so
    // the mismatch gets caught on the next edit rather than sitting
    // undetected under a newer edit that otherwise looks completely clean.
    await flagBroken();
    return {
      ok: false,
      message:
        "This guard was edited elsewhere while the update was in progress, and the login email may now be out of sync. Please check its current details and contact support if anything looks wrong.",
    };
  }
  return { ok: true };
}
