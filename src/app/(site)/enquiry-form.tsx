"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { FormError, TextField } from "@/components/form-fields";
import { ThreeDotLoader } from "@/components/three-dot-loader";
import { EMPTY_ENQUIRY, ENQUIRY_LIMITS, enquiryWhatsAppMessage, type EnquiryKind } from "@/lib/enquiry";
import { CONTACT } from "@/lib/site";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import { sendEnquiry } from "./enquiry-actions";
import { SiteButton } from "./site-button";

export function EnquiryForm({ kind }: { kind: EnquiryKind }) {
  // The action itself, never sendEnquiry.bind(...): a new copy on each render
  // makes the server redraw forever when the form is sent without JavaScript.
  const [state, action, sending] = useActionState(sendEnquiry, { status: "idle" });
  const box = useRef<HTMLDivElement>(null);

  // Take the reader, and a screen reader, to whatever they need to see next.
  useEffect(() => {
    if (state.status === "idle") return;
    const next = box.current?.querySelector<HTMLElement>('[data-sent], [aria-invalid="true"], [data-problem]');
    next?.focus({ preventScroll: true });
    next?.scrollIntoView({ block: "center" });
  }, [state]);

  if (state.status === "sent") {
    return (
      <div ref={box}>
        <h2 data-sent tabIndex={-1} className="text-[clamp(30px,3.4vw,48px)] leading-none font-medium tracking-[-0.04em] !outline-none">
          Thank you, {state.name}.
        </h2>
        <p className="mt-5 max-w-[42ch] text-[18px] leading-relaxed text-night/80">
          {kind === "demo" ? "Your demo request has reached us" : "Your message has reached us"}. We’ll reply to the email or number you gave.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          {CONTACT.whatsapp ? (
            <a
              href={buildWhatsAppLink(CONTACT.whatsapp, enquiryWhatsAppMessage(kind, state))}
              target="_blank"
              rel="noopener"
              className="inline-flex min-h-13 items-center rounded-full bg-route px-7 text-[17px] font-medium text-white hover:bg-[#1f50e6]"
            >
              Chat now on WhatsApp
            </a>
          ) : (
            <SiteButton href="/#how-it-works">See how it works</SiteButton>
          )}
        </div>
      </div>
    );
  }

  const values = state.status === "error" ? state.values : EMPTY_ENQUIRY;
  const errors = state.status === "error" ? state.errors : {};
  const problem = state.status === "error" ? state.problem : null;

  return (
    <div ref={box}>
      <form action={action} noValidate className="flex flex-col gap-5">
        <input type="hidden" name="kind" value={kind} />
        <TextField tone="white" label="Your name" name="name" autoComplete="name" required maxLength={ENQUIRY_LIMITS.name} defaultValue={values.name} error={errors.name} />
        <TextField
          tone="white"
          label={kind === "demo" ? "Estate or organisation" : "Estate or organisation (optional)"}
          name="estate"
          autoComplete="organization"
          required={kind === "demo"}
          maxLength={ENQUIRY_LIMITS.estate}
          defaultValue={values.estate}
          error={errors.estate}
        />
        <TextField
          tone="white"
          label="Email or phone number"
          name="contact"
          required
          maxLength={ENQUIRY_LIMITS.contact}
          defaultValue={values.contact}
          error={errors.contact}
          hint="We’ll only use this to reply to you."
        />
        {kind === "demo" ? (
          <TextField
            tone="white"
            label="About how many homes? (optional)"
            name="homes"
            maxLength={ENQUIRY_LIMITS.homes}
            defaultValue={values.homes}
            error={errors.homes}
          />
        ) : null}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="enquiry-message" className="text-[15px] font-semibold">
            {kind === "demo" ? "Anything we should know? (optional)" : "What would you like to know?"}
          </label>
          <textarea
            id="enquiry-message"
            name="message"
            rows={5}
            required={kind === "question"}
            maxLength={ENQUIRY_LIMITS.message}
            defaultValue={values.message}
            aria-invalid={errors.message ? true : undefined}
            aria-describedby={errors.message ? "enquiry-message-note" : undefined}
            className={`w-full resize-y rounded-[18px] bg-white px-4 py-3 text-base outline-none focus:ring-2 focus:ring-navy ${errors.message ? "ring-2 ring-danger" : ""}`}
          />
          {errors.message ? (
            <p id="enquiry-message-note" role="alert" className="text-sm font-medium text-danger">
              {errors.message}
            </p>
          ) : null}
        </div>

        {/* Hidden from people. A robot that fills in every box gives itself away. */}
        <div aria-hidden="true" className="absolute -left-[9999px]">
          <label>
            Leave this empty
            <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </div>

        {problem ? (
          <div data-problem tabIndex={-1} className="!outline-none">
            <FormError>{problem}</FormError>
          </div>
        ) : null}

        <button
          type="submit"
          disabled={sending}
          className="inline-flex min-h-14 items-center justify-center gap-2.5 rounded-full bg-route px-8 text-[18px] font-medium text-white transition-[background-color,scale] duration-150 hover:bg-[#1f50e6] active:scale-[0.98] disabled:opacity-70 sm:self-start"
        >
          {sending ? <ThreeDotLoader /> : null}
          {sending ? "Sending" : kind === "demo" ? "Request my demo" : "Send my message"}
        </button>
        <p className="text-[15px] leading-relaxed text-night/70">
          What you send is kept privately. See our{" "}
          <Link href="/privacy" className="underline underline-offset-3">
            privacy policy
          </Link>
          .
        </p>
      </form>
    </div>
  );
}
