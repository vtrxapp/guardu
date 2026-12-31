"use server";

import { headers } from "next/headers";
import { checkEnquiry, readEnquiry, type EnquiryField, type EnquiryKind, type EnquiryValues } from "@/lib/enquiry";
import { enquirySender } from "@/lib/enquiry-sender";
import { createAdminClient } from "@/lib/supabase/admin";

export type EnquiryState =
  | { status: "idle" }
  | { status: "sent"; name: string; estate: string }
  | {
      status: "error";
      values: EnquiryValues;
      errors: Partial<Record<EnquiryField, string>>;
      /** Why it couldn't be sent, when nothing is wrong with the answers. */
      problem: string | null;
    };

// Open to anyone, signed in or not: this is how a stranger gets in touch.
export async function sendEnquiry(_previous: EnquiryState, formData: FormData): Promise<EnquiryState> {
  const kind: EnquiryKind = formData.get("kind") === "question" ? "question" : "demo";
  const values = readEnquiry(formData);
  const sent: EnquiryState = { status: "sent", name: values.name, estate: values.estate };

  // A box people never see. Only a robot filling in everything would, so let
  // it believe it worked.
  if (formData.get("website")) return sent;

  const errors = checkEnquiry(kind, values);
  if (Object.keys(errors).length > 0) return { status: "error", values, errors, problem: null };

  const failed = (problem: string): EnquiryState => ({ status: "error", values, errors: {}, problem });
  const tryAgain = "We couldn't send that just now. Nothing you typed is lost, so please try again in a few minutes.";

  // The table takes rows only from here, so that nobody can get round the
  // limit on how many one connection may send.
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) {
    console.error("enquiry not saved: SUPABASE_SERVICE_ROLE_KEY is not set");
    return failed(tryAgain);
  }
  // Vercel writes this header itself, over anything the sender put there.
  const sender = enquirySender((await headers()).get("x-forwarded-for"), secret);

  const { error } = await createAdminClient().from("enquiries").insert({
    sender,
    kind,
    name: values.name,
    estate: values.estate || null,
    contact: values.contact,
    homes: values.homes || null,
    message: values.message || null,
  });

  if (error) {
    console.error("enquiry insert failed", error.code, error.message);
    // The table's daily limit (limit_enquiries), which can last until tomorrow.
    if (error.code === "P0001") {
      return failed("This form has taken all it can for today. Please keep a copy of what you typed and try again tomorrow.");
    }
    return failed(tryAgain);
  }
  return sent;
}
