import type { ReactNode } from "react";

// The frame around signing in and resetting a password: the gate itself on
// ink, and the form beside it (under it on a phone).
export function AuthShell({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <main className="flex flex-1 flex-col bg-navy text-navy lg:grid lg:grid-cols-2">
      <div className="flex items-center justify-center px-6 pt-8 pb-7 text-white lg:relative lg:items-end lg:justify-start lg:overflow-hidden lg:p-12">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-on-dark.svg" alt="Vaultex" width={190} height={38} className="lg:absolute lg:top-12 lg:left-12" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/mark-on-dark.svg"
          alt=""
          className="hidden lg:absolute lg:top-1/2 lg:left-1/2 lg:block lg:h-[min(46vh,26rem)] lg:w-auto lg:-translate-1/2"
        />
        <p className="hidden max-w-xs text-2xl leading-snug font-medium tracking-[-0.02em] lg:relative lg:block">
          Every visitor expected, every arrival on record.
        </p>
      </div>

      <div className="flex flex-1 flex-col rounded-t-[28px] bg-bg px-5 pt-8 pb-[max(2rem,env(safe-area-inset-bottom))] sm:items-center sm:justify-center lg:rounded-none lg:px-10">
        <div className="w-full sm:max-w-sm">
          <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.03em]">{title}</h1>
          {note ? <p className="mt-1.5 text-base text-navy/65">{note}</p> : null}
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </main>
  );
}
