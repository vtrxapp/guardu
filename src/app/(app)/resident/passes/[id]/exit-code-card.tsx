"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/button";
import { PassCodeChip } from "@/components/pass-code-chip";
import { firstName } from "@/lib/visitors";
import { buildExitCodeMessage, buildWhatsAppLink } from "@/lib/whatsapp";
import { generateExitCode } from "../../actions";

// For someone who has arrived and hasn't been logged out yet: the code the
// guard checks when they leave.
export function ExitCodeCard({
  entryLogId,
  code,
  visitorName,
  visitorPhone,
  estateName,
}: {
  entryLogId: string;
  code: string | null;
  visitorName: string;
  visitorPhone: string;
  estateName: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function generate() {
    setError(null);
    startTransition(async () => {
      const res = await generateExitCode(entryLogId);
      if (!res.ok) {
        setError(res.message);
        return;
      }
      router.refresh();
    });
  }

  return (
    <section className="flex flex-col gap-4 rounded-[32px] bg-card p-5">
      <div>
        <h2 className="text-[19px] font-semibold">{code ? "Exit code" : `${firstName(visitorName)} leaving soon?`}</h2>
        <p className="mt-1 text-base leading-snug text-navy/75">
          {code
            ? "They show this to the guard on the way out."
            : "Make an exit code for the guard to check on the way out."}
        </p>
      </div>
      {error ? (
        <p role="alert" className="text-base font-medium text-danger">
          {error}
        </p>
      ) : null}
      {code ? (
        <>
          <div className="flex justify-center">
            <PassCodeChip code={code} />
          </div>
          <a
            href={buildWhatsAppLink(visitorPhone, buildExitCodeMessage(visitorName, code, estateName))}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-14 items-center justify-center gap-2.5 rounded-full bg-solid text-[17px] font-semibold text-white transition-transform duration-100 active:scale-[0.98]"
          >
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
            Send exit code
          </a>
        </>
      ) : (
        <Button variant="secondary" size="lg" className="!rounded-full" loading={pending} loadingText="Making code..." onClick={generate}>
          Make exit code
        </Button>
      )}
    </section>
  );
}
