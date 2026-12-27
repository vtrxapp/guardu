"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { SiteButton } from "./site-button";
import { SiteMark } from "./site-mark";

const LINKS = [
  { href: "/#platform", label: "Platform" },
  { href: "/#solutions", label: "Solutions" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/contact", label: "Contact" },
];

export function SiteNav() {
  // See-through only over the homepage's dark opening picture.
  const home = usePathname() === "/";
  const [scrolled, setScrolled] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setScrolled(!entry.isIntersecting));
    if (top.current) observer.observe(top.current);
    return () => observer.disconnect();
  }, []);

  const close = () => menu.current?.hidePopover();

  return (
    <>
      <span ref={top} aria-hidden="true" className="absolute top-0 left-0 h-6 w-px" />
      <header
        data-solid={scrolled || !home ? "" : undefined}
        className="site-bar fixed inset-x-0 top-0 z-40 flex h-18 items-center gap-1 px-5 text-white md:px-[3.2vw]"
      >
        <Link href="/" aria-label="Vaultex, home" className="mr-auto flex min-h-11 items-center gap-2.5 text-[22px] font-semibold tracking-[-0.04em]">
          <SiteMark className="h-6 w-auto" />
          <span className="max-[359px]:hidden">vaultex</span>
        </Link>
        <nav aria-label="Main" className="hidden items-center lg:flex">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="flex min-h-11 items-center px-4 text-base text-white/85 hover:text-white">
              {link.label}
            </Link>
          ))}
        </nav>
        <Link href="/login" className="hidden min-h-11 items-center px-4 text-base text-white/85 hover:text-white sm:flex">
          Sign in
        </Link>
        <SiteButton href="/request-a-demo" className="ml-2 !min-h-11 !px-5 !text-base">
          Request a demo
        </SiteButton>
        <button
          type="button"
          popoverTarget="site-menu"
          aria-label="Open the menu"
          className="-mr-2 ml-1 flex h-11 w-11 flex-col items-center justify-center gap-[7px] lg:hidden"
        >
          <span className="h-0.5 w-6 rounded-full bg-white" />
          <span className="h-0.5 w-6 rounded-full bg-white" />
        </button>
      </header>

      <div ref={menu} id="site-menu" popover="auto" role="dialog" aria-label="Menu" className="flex-col overflow-y-auto bg-night px-5 pb-8 text-white">
        <div className="flex h-18 shrink-0 items-center justify-between">
          <SiteMark className="h-6 w-auto" />
          <button
            type="button"
            popoverTarget="site-menu"
            popoverTargetAction="hide"
            aria-label="Close the menu"
            className="-mr-2 flex h-11 w-11 items-center justify-center"
          >
            <X className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>
        <nav aria-label="Menu" className="mt-4 flex flex-col">
          {[...LINKS, { href: "/login", label: "Sign in" }].map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={close}
              className="flex min-h-16 items-center border-b border-white/15 text-[28px] font-medium tracking-[-0.03em]"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto pt-8" onClick={close}>
          <SiteButton href="/request-a-demo" className="w-full">
            Request a demo
          </SiteButton>
        </div>
      </div>
    </>
  );
}
