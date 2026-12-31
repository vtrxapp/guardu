"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Bell, UserPlus } from "lucide-react";
import { Button } from "@/components/button";
import { TextField } from "@/components/form-fields";
import { PassCodeChip } from "@/components/pass-code-chip";
import { Segmented } from "@/components/segmented";
import {
  DEMO_ESTATE,
  DEMO_HOUSE,
  DEMO_RESIDENT,
  type DemoDay,
  type DemoGate,
  type DemoPass,
  type DemoState,
} from "@/lib/demo-gate";
import { formatHarareClockTime, formatHarareDate, formatTime12h } from "@/lib/time";
import { firstName, formatPassCode, keepTimesTogether } from "@/lib/visitors";
import { buildPassMessage } from "@/lib/whatsapp";

// The resident's half of the demo, drawn as their phone.
export function ResidentPhone({ demo, state, onGoToGate }: { demo: DemoGate; state: DemoState; onGoToGate: () => void }) {
  const pass = state.passes.find((p) => p.id === state.mine);
  const { notice } = state;
  // Said aloud when a code is made. The notices speak for themselves.
  const code = pass?.arrivedAt ? pass.exitCode : pass?.code;
  const ready = pass && code && !notice ? `${pass.arrivedAt ? "Exit code" : "Pass"} ready for ${pass.visitor_name}: ${formatPassCode(code)}.` : "";

  return (
    <div className="flex flex-1 flex-col rounded-[44px] bg-navy p-2.5">
      <div
        className={`relative flex min-h-[38rem] flex-1 flex-col overflow-hidden rounded-[34px] px-4 pt-5 pb-5 transition-colors duration-300 ${
          pass && !pass.leftAt ? "bg-accent" : "bg-bg"
        }`}
      >
        <p role="status" className="sr-only">
          {ready}
        </p>
        <div aria-live="polite">
          {notice ? (
            <div
              key={notice.id}
              className="mb-4 flex animate-[toast-in_300ms_cubic-bezier(.2,.8,.2,1)_both] items-start gap-3 rounded-[22px] bg-navy px-4 py-3.5 text-white motion-reduce:animate-none"
            >
              <Bell className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-base leading-snug font-semibold">{notice.title}</p>
                <p className="text-[15px] leading-snug break-words text-white/80">{notice.body}</p>
              </div>
            </div>
          ) : null}
        </div>

        {pass ? (
          <PassView key={pass.id} demo={demo} pass={pass} onGoToGate={onGoToGate} />
        ) : (
          <InviteForm onCreate={demo.createPass} />
        )}
      </div>
    </div>
  );
}

function InviteForm({ onCreate }: { onCreate: DemoGate["createPass"] }) {
  const [name, setName] = useState("Tariro");
  const [plate, setPlate] = useState("");
  const [day, setDay] = useState<DemoDay>("today");
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="flex flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) setError("Enter your visitor's name.");
        else onCreate(name, plate, day);
      }}
    >
      <p className="text-[15px] text-navy/65">
        You are {DEMO_RESIDENT}, {DEMO_HOUSE}
      </p>
      <h2 className="mt-1 text-[28px] leading-tight font-semibold tracking-[-0.03em]">Who&apos;s coming?</h2>

      <div className="mt-5 flex flex-col gap-4">
        <TextField
          tone="white"
          label="Visitor's name"
          value={name}
          error={error}
          maxLength={40}
          autoComplete="off"
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
        />
        <TextField
          tone="white"
          label="Number plate (optional)"
          value={plate}
          maxLength={12}
          autoComplete="off"
          autoCapitalize="characters"
          placeholder="AFK 4821"
          onChange={(e) => setPlate(e.target.value)}
        />
        <div className="flex flex-col gap-1.5">
          <span className="text-[15px] font-semibold">When?</span>
          <Segmented
            label="When are they coming?"
            options={[
              { value: "today", label: "Today" },
              { value: "tomorrow", label: "Tomorrow" },
            ]}
            value={day}
            onChange={setDay}
          />
        </div>
      </div>

      <Button type="submit" size="lg" className="mt-auto" icon={<UserPlus className="h-5 w-5" aria-hidden="true" />}>
        Create pass
      </Button>
    </form>
  );
}

function PassView({ demo, pass, onGoToGate }: { demo: DemoGate; pass: DemoPass; onGoToGate: () => void }) {
  const name = firstName(pass.visitor_name);
  const code = pass.arrivedAt ? pass.exitCode : pass.code;
  const heading = pass.leftAt ? "All done" : pass.exitCode ? "Exit code ready" : pass.arrivedAt ? "Inside now" : "Pass ready";

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div>
        <p className="text-[15px] text-navy/80">{heading}</p>
        <h2 className="mt-0.5 text-[32px] leading-[1.05] font-semibold tracking-[-0.035em] break-words">{pass.visitor_name}</h2>
        <p className="mt-1.5 text-base leading-snug">
          {pass.leftAt && pass.arrivedAt
            ? `In at ${formatHarareClockTime(pass.arrivedAt)}, left at ${formatHarareClockTime(pass.leftAt)}.`
            : pass.arrivedAt
              ? `Came in at ${formatHarareClockTime(pass.arrivedAt)}.`
              : keepTimesTogether(`${formatHarareDate(pass.valid_from)}, ${formatTime12h(pass.arrival_time_start)} to ${formatTime12h(pass.arrival_time_end)}`)}
        </p>
      </div>

      {code && !pass.leftAt ? (
        <div className="flex flex-col items-center gap-3 rounded-[32px] bg-white px-3 pt-5 pb-4">
          <QrImage code={code} />
          <PassCodeChip code={code} />
          <p className="text-[15px] text-navy/65">{pass.exitCode ? `${name} shows this on the way out.` : "Works once."}</p>
        </div>
      ) : null}

      {!pass.arrivedAt ? (
        <div>
          <p className="text-[15px] font-semibold">What {name} gets on WhatsApp</p>
          <p className="mt-1.5 rounded-[22px] rounded-tl-[6px] bg-white px-4 py-3 text-[15px] leading-snug break-words whitespace-pre-line">
            {buildPassMessage(pass, DEMO_ESTATE, DEMO_HOUSE, DEMO_RESIDENT)}
          </p>
        </div>
      ) : null}

      {pass.arrivedAt && !pass.exitCode ? (
        <div className="rounded-[32px] bg-white p-5">
          <h3 className="text-[19px] font-semibold">{name} leaving soon?</h3>
          <p className="mt-1 mb-4 text-base leading-snug text-navy/75">
            Make an exit code for the guard to check on the way out.
          </p>
          <Button variant="secondary" size="lg" onClick={demo.createExitCode}>
            Make exit code
          </Button>
        </div>
      ) : null}

      <div className="mt-auto flex flex-col gap-2.5">
        {code && !pass.leftAt ? (
          <Button
            variant="secondary"
            size="lg"
            className="xl:hidden"
            icon={<ArrowRight className="h-5 w-5" aria-hidden="true" />}
            onClick={onGoToGate}
          >
            Now be the guard
          </Button>
        ) : null}
        <Button variant={pass.leftAt ? "primary" : "on-color"} size="lg" onClick={demo.newVisitor}>
          Invite someone else
        </Button>
      </div>
    </div>
  );
}

// Drawn in the browser, and only fetched once there's a code to draw.
function QrImage({ code }: { code: string }) {
  const [image, setImage] = useState<{ code: string; url: string } | null>(null);

  useEffect(() => {
    let current = true;
    import("qrcode")
      .then((QRCode) =>
        QRCode.toDataURL(code, { margin: 1, width: 352, color: { dark: "#10130f", light: "#ffffff" } }),
      )
      .then((url) => {
        if (current) setImage({ code, url });
      })
      // The code itself is right underneath, so there's nothing to repair.
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [code]);

  return (
    <div className="h-44 w-44">
      {image?.code === code ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image.url} alt={`QR code for ${code}`} width={176} height={176} />
      ) : null}
    </div>
  );
}
