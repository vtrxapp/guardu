import type { ReactNode } from "react";

// The headline on night, the form beside it on plaster.
export function EnquiryPage({ title, intro, aside, children }: { title: string; intro: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid lg:min-h-svh lg:grid-cols-2">
      <div className="bg-night px-5 pt-28 pb-12 text-white md:px-[5vw] lg:pt-44">
        <h1 className="max-w-[12ch] text-[clamp(42px,5.6vw,88px)] leading-[0.96] font-medium tracking-[-0.045em] text-balance">{title}</h1>
        <p className="mt-6 max-w-[40ch] text-[clamp(18px,1.5vw,21px)] leading-relaxed text-[#c6d0e0]">{intro}</p>
        {aside}
      </div>
      <div className="on-light relative bg-plaster px-5 py-14 md:px-[5vw] lg:pt-44">
        <div className="max-w-[560px]">{children}</div>
      </div>
    </div>
  );
}
