import { describeValidWindow, formatHarareDate, formatTime12h, type PassWindow } from "@/lib/time";

// ZvikoLabz, who build Vaultex, on WhatsApp: the number on zvikolabz.dev. A
// manager's "Contact support" and the demo both go here. Residents and guards
// go to their own estate's manager instead, who can forward anything on.
export const COMPANY_PHONE = "+263779044050";

type PassForMessage = PassWindow & {
  code: string;
  visitor_name: string;
  pass_kind: "entry" | "exit";
};

export function buildPassMessage(
  pass: PassForMessage,
  estateName: string,
  houseLabel: string,
  residentName: string,
): string {
  const leaving = pass.pass_kind === "exit";
  const sameDay = pass.pass_type === "recurring" || pass.valid_from === pass.valid_until;
  const leaveBy = `${sameDay ? "" : `${formatHarareDate(pass.valid_until)}, `}${formatTime12h(pass.arrival_time_end)}`;
  return (
    `Hi ${pass.visitor_name}, here is your ${leaving ? "exit" : "visitor access"} code for ${estateName}: ${pass.code}\n\n` +
    `Please show this code to the guard at the gate${leaving ? " when you leave" : ""}, ${describeValidWindow(pass)}.${leaving ? "" : ` Please leave by ${leaveBy}.`}\n\n` +
    `Visiting: ${houseLabel} (${residentName})`
  );
}

export function buildExitCodeMessage(visitorName: string, code: string, estateName: string): string {
  return (
    `Hi ${visitorName}, here is your exit code for ${estateName}: ${code}\n\n` +
    `Please show this code to the guard at the gate when you're ready to leave.`
  );
}

export function buildWhatsAppLink(phoneE164: string, message: string): string {
  const phoneDigits = phoneE164.replace("+", "");
  return `https://wa.me/${phoneDigits}?text=${encodeURIComponent(message)}`;
}

// A WhatsApp "click to chat" link with no specific recipient - opens the
// chat picker so the person can forward the message to anyone, instead of
// prefilling a single contact's chat.
export function buildWhatsAppShareLink(message: string): string {
  return buildWhatsAppLink("", message);
}
