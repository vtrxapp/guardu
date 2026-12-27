import type { ReactNode } from "react";

// Title, what the page is about, and what can be done from it.
export function PageHeader({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <div>
        <h1 className="text-[28px] leading-[1.1] font-semibold tracking-[-0.035em] sm:text-[34px]">{title}</h1>
        {note ? <p className="mt-1 text-[15px] text-navy/65">{note}</p> : null}
      </div>
      {children}
    </div>
  );
}

// Says what an empty list means and what to do about it.
export function EmptyNote({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 pt-7 pb-8 text-center">
      <p className="text-base font-semibold">{title}</p>
      {children ? <p className="mt-1 max-w-md text-[15px] text-navy/65">{children}</p> : null}
    </div>
  );
}
