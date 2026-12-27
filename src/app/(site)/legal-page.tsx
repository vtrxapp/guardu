import Link from "next/link";
import type { ReactNode } from "react";
import { LEGAL_PAGES_CHECKED } from "@/lib/site";

export type LegalSection = { title: string; body: ReactNode };

export function LegalPage({ title, updated, intro, sections }: { title: string; updated: string; intro: string; sections: LegalSection[] }) {
  return (
    <div className="on-light bg-plaster px-5 pt-32 pb-24 md:px-[5vw] lg:pt-44">
      <article className="mx-auto max-w-[760px]">
        {LEGAL_PAGES_CHECKED ? null : (
          <p className="mb-8 rounded-[18px] bg-white px-5 py-4 text-[17px]">
            <strong className="font-medium">This is a draft.</strong> It still needs to be checked by a lawyer.
          </p>
        )}
        <h1 className="text-[clamp(42px,5.6vw,80px)] leading-[0.96] font-medium tracking-[-0.045em]">{title}</h1>
        <p className="mt-5 text-[17px] text-night/70">Last updated {updated}</p>
        <p className="mt-8 text-[20px] leading-relaxed">{intro}</p>
        {sections.map((section) => (
          <section key={section.title} className="mt-10">
            <h2 className="text-[26px] leading-tight font-medium tracking-[-0.025em]">{section.title}</h2>
            <div className="mt-3 flex flex-col gap-3 text-[17px] leading-relaxed text-night/80 [&_li]:ml-5 [&_li]:list-disc [&_li]:py-1">{section.body}</div>
          </section>
        ))}
        <p className="mt-12 text-[17px]">
          <Link href="/contact" className="underline underline-offset-4">
            Contact us
          </Link>{" "}
          with any question about this page.
        </p>
      </article>
    </div>
  );
}
