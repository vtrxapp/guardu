"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { ThreeDotLoader } from "@/components/three-dot-loader";

const TABS = [
  { href: "/manager/log", label: "At the gate" },
  { href: "/manager/log/expected", label: "Expected" },
];

function TabLabel({ children }: { children: string }) {
  const { pending } = useLinkStatus();
  return (
    <>
      <span className={pending ? "opacity-0" : ""}>{children}</span>
      {pending ? (
        <span className="absolute inset-0 flex items-center justify-center">
          <ThreeDotLoader size="sm" />
        </span>
      ) : null}
    </>
  );
}

// Between who has been and who has been invited.
export function LogTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Visitors" className="grid w-full grid-cols-2 gap-1 rounded-full bg-card p-1 sm:w-80">
      {TABS.map(({ href, label }) => {
        const on = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={on ? "page" : undefined}
            className={`relative flex h-11 items-center justify-center rounded-full text-[15px] font-semibold ${
              on ? "bg-chosen text-chosen-ink" : "text-navy/65"
            }`}
          >
            <TabLabel>{label}</TabLabel>
          </Link>
        );
      })}
    </nav>
  );
}
