"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { ThreeDotLoader } from "@/components/three-dot-loader";

const LINKS = [
  { href: "/guard", label: "Gate" },
  { href: "/guard/inside", label: "Inside" },
  { href: "/guard/shift-log", label: "Shift log" },
  { href: "/guard/schedule", label: "Schedule" },
];

// Shows the three-dot loader over the label while this tab is loading, so a
// tap always visibly does something without the tab changing width.
function NavLabel({ label }: { label: string }) {
  const { pending } = useLinkStatus();
  return (
    <>
      <span className={pending ? "opacity-0" : ""}>{label}</span>
      {pending ? (
        <span className="absolute inset-0 flex items-center justify-center">
          <ThreeDotLoader size="sm" />
        </span>
      ) : null}
    </>
  );
}

export function GuardNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Guard" className="grid grid-cols-[auto_auto_auto_auto] gap-1 rounded-full bg-navy/5 p-1 split:flex split:bg-transparent split:p-0">
      {LINKS.map(({ href, label }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`relative flex h-11 items-center justify-center whitespace-nowrap rounded-full px-2 text-[14px] min-[380px]:text-[15px] font-semibold transition-transform duration-100 active:scale-95 split:h-12 split:px-4 split:text-base ${
              active ? "bg-solid text-white" : "text-navy/65"
            }`}
          >
            <NavLabel label={label} />
          </Link>
        );
      })}
    </nav>
  );
}
