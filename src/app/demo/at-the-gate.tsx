import { Smartphone } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/button";
import { DEMO_RESIDENT, type DemoState } from "@/lib/demo-gate";
import { firstName, initials } from "@/lib/visitors";

// Whoever has pulled up at the gate, saying their code the way a visitor would.
export function AtTheGate({ state, onSeePhone }: { state: DemoState; onSeePhone: () => void }) {
  const { visitor, notice } = state;

  return (
    <div role="status" className="flex min-h-[5.5rem] flex-wrap items-center gap-x-4 gap-y-3 rounded-[28px] bg-white px-4 py-3.5 sm:px-5">
      {visitor ? (
        <div
          key={visitor.code}
          className="flex min-w-0 flex-1 animate-[arrive_300ms_cubic-bezier(.2,.8,.2,1)_both] items-center gap-3.5 motion-reduce:animate-none"
        >
          <Avatar
            size={48}
            className="!bg-accent"
            fallback={
              <span className="text-base font-semibold" aria-hidden="true">
                {visitor.name === "Stranger" ? "?" : initials(visitor.name)}
              </span>
            }
          />
          <div className="min-w-0">
            <p className="text-lg leading-snug font-semibold text-pretty break-words">
              &ldquo;{visitor.says}&rdquo;
            </p>
            <p className="mt-0.5 text-[15px] leading-snug text-navy/65">
              {visitor.leaving ? "Switch to Leaving, then type it in." : "Type it on the keypad."} Scan QR works too.
            </p>
          </div>
        </div>
      ) : (
        <>
          <p className="min-w-0 flex-1 basis-60 text-base leading-snug text-navy/75">
            {notice
              ? `The gate is clear. ${firstName(DEMO_RESIDENT)}'s phone just got the news.`
              : "Nobody at the gate yet. Make a pass on the resident's phone and your visitor will turn up here."}
          </p>
          <Button
            variant={notice ? "primary" : "secondary"}
            size="md"
            fullWidth={false}
            className="xl:hidden"
            icon={<Smartphone className="h-5 w-5" aria-hidden="true" />}
            onClick={onSeePhone}
          >
            {notice ? "See the phone" : "Make a pass"}
          </Button>
        </>
      )}
    </div>
  );
}
