import Link from "next/link";
import { CONTACT, SOCIAL_LINKS } from "@/lib/site";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import { SiteMark } from "./site-mark";

const COLUMNS = [
  {
    title: "Platform",
    links: [
      { href: "/#platform", label: "How it connects" },
      { href: "/#how-it-works", label: "How it works" },
      { href: "/#included", label: "What’s included" },
      { href: "/login", label: "Sign in" },
    ],
  },
  {
    title: "Solutions",
    links: [
      { href: "/#residents", label: "Residents" },
      { href: "/#security", label: "Security teams" },
      { href: "/#managers", label: "Estate managers" },
    ],
  },
];

const link = "flex min-h-11 items-center text-[17px] text-white/75 hover:text-white";

export function SiteFooter() {
  const contact = [
    { href: "/request-a-demo", label: "Request a demo" },
    { href: "/contact", label: "Contact us" },
    ...(CONTACT.whatsapp ? [{ href: buildWhatsAppLink(CONTACT.whatsapp, "Hello Vaultex"), label: "WhatsApp" }] : []),
    ...(CONTACT.email ? [{ href: `mailto:${CONTACT.email}`, label: CONTACT.email }] : []),
    ...SOCIAL_LINKS,
  ];

  return (
    <footer className="overflow-hidden bg-navy px-5 pt-20 text-white md:px-[5vw] md:pt-28">
      <div className="mx-auto grid max-w-[1560px] gap-12 sm:grid-cols-3 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <p className="max-w-[24ch] text-[22px] leading-snug tracking-[-0.02em] text-white/85 sm:col-span-3 lg:col-span-1">
          Visitor access for gated estates, from the invitation to the gate to the record.
        </p>
        {[...COLUMNS, { title: "Contact", links: contact }].map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className="mb-2 text-[17px] font-medium">{column.title}</h2>
            <ul>
              {column.links.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={link}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className="mx-auto mt-16 flex max-w-[1560px] flex-wrap items-center gap-x-8 border-t border-white/15 pt-4">
        <div className="mr-auto flex flex-wrap items-center gap-x-8 text-[15px] text-white/65">
          <p>© {new Date().getFullYear()} Vaultex</p>
          <p>
            Built by{" "}
            <a href="https://zvikolabz.dev" target="_blank" rel="noopener" className="inline-flex min-h-11 items-center underline underline-offset-3 hover:text-white">
              zvikolabz.dev
            </a>
          </p>
        </div>
        <Link href="/privacy" className={`${link} !text-[15px]`}>
          Privacy policy
        </Link>
        <Link href="/terms" className={`${link} !text-[15px]`}>
          Terms
        </Link>
      </div>

      {/* The name across the whole width, sinking into the edge of the page. */}
      <div aria-hidden="true" className="-mb-[3.2vw] flex items-end justify-center gap-[2.4vw] pt-10 text-[24.5vw] leading-[0.95] font-semibold tracking-[-0.06em] text-white/[0.07]">
        <SiteMark className="mb-[4.9vw] h-[13.6vw] w-auto" />
        vaultex
      </div>
    </footer>
  );
}
