import type { GateReason } from "./gate-check";

const CHECK_THE_DIGITS = "Check the digits with the visitor and try again.";

// What to do about each refusal. Null where the reason already says it.
export const ENTRY_ADVICE: Record<GateReason, string | null> = {
  not_found: "Check the digits with the visitor and try again, or call the resident they are here to see.",
  wrong_direction: "If they are leaving, switch to Leaving and enter it again. To come in they need an entry code.",
  cancelled: "The resident cancelled it. If the visitor is expected, the resident can send a new one.",
  used: "If the visitor is expected, the resident can send a new one.",
  blocked: "Do not let them in. Contact the estate manager.",
  not_yet_valid: "The resident can change the time from their phone.",
  expired: "The resident can change the time from their phone.",
  verification_unavailable: null,
};

export const EXIT_ADVICE: Record<GateReason, string | null> = {
  ...ENTRY_ADVICE,
  not_found: `${CHECK_THE_DIGITS} The resident can send an exit code from their phone.`,
  wrong_direction: "If they are arriving, switch to Arriving and enter it again.",
  used: "The resident can send a new exit code from their phone.",
};
