"use client";

import type { ReactNode } from "react";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { House, Plus, Users } from "lucide-react";
import { ThreeDotLoader } from "@/components/three-dot-loader";

// Swaps in the loader while the tapped page loads, so a tap always
// visibly does something.
function Pending({ children }: { children: ReactNode }) {
  const { pending } = useLinkStatus();
  return pending ? <ThreeDotLoader size="sm" /> : children;
}

export function ResidentNav() {
  const pathname = usePathname();
  const tab = (href: string) =>
    `flex h-[52px] w-[52px] items-center justify-center rounded-full transition-transform duration-100 active:scale-95 ${
      pathname === href ? "bg-white/15 text-accent" : "text-white"
    }`;

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-5 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-30 mx-auto grid h-[68px] max-w-sm grid-cols-[52px_1fr_52px] items-center gap-2 rounded-full bg-navy px-2 shadow-[0_12px_30px_rgb(16_19_15/0.28)]"
    >
      <Link href="/resident" aria-label="Home" aria-current={pathname === "/resident" ? "page" : undefined} className={tab("/resident")}>
        <Pending>
          <House className="h-[22px] w-[22px]" aria-hidden="true" />
        </Pending>
      </Link>
      <Link
        href="/resident/new"
        className="flex h-[52px] items-center justify-center gap-2 rounded-full bg-accent text-[17px] font-semibold whitespace-nowrap text-navy max-[359px]:gap-1 max-[359px]:text-[15px] transition-transform duration-100 active:scale-[0.98]"
      >
        <Pending>
          <Plus className="h-5 w-5" strokeWidth={2.4} aria-hidden="true" />
          Invite a visitor
        </Pending>
      </Link>
      <Link
        href="/resident/visitors"
        aria-label="All visitors"
        aria-current={pathname === "/resident/visitors" ? "page" : undefined}
        className={tab("/resident/visitors")}
      >
        <Pending>
          <Users className="h-[22px] w-[22px]" aria-hidden="true" />
        </Pending>
      </Link>
    </nav>
  );
}
