"use client";

import { useState, type ReactNode } from "react";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import {
  Ban,
  CalendarDays,
  ChevronDown,
  House,
  LayoutDashboard,
  Menu,
  ScrollText,
  Settings,
  Shield,
  X,
  type LucideIcon,
} from "lucide-react";
import { Modal } from "@/components/modal";
import { ThreeDotLoader } from "@/components/three-dot-loader";

type Item = { href: string; label: string; icon: LucideIcon };

const OVERVIEW: Item = { href: "/manager", label: "Overview", icon: LayoutDashboard };
const SETTINGS: Item = { href: "/settings", label: "Settings", icon: Settings };
const GROUPS: { name: string; items: Item[] }[] = [
  {
    name: "Gate",
    items: [
      { href: "/manager/log", label: "Visitor log", icon: ScrollText },
      { href: "/manager/schedule", label: "Duty schedule", icon: CalendarDays },
      { href: "/manager/blocked", label: "Blocked list", icon: Ban },
    ],
  },
  {
    name: "People",
    items: [
      { href: "/manager/residents", label: "Residents and houses", icon: House },
      { href: "/manager/guards", label: "Guards", icon: Shield },
    ],
  },
];

// Swaps to the three-dot loader while this page is loading, so a click
// always visibly does something.
function NavIcon({ icon: Icon }: { icon: LucideIcon }) {
  const { pending } = useLinkStatus();
  return (
    <span className="flex w-5 shrink-0 justify-center">
      {pending ? <ThreeDotLoader size="sm" /> : <Icon className="h-[19px] w-[19px]" aria-hidden="true" />}
    </span>
  );
}

function NavLink({ href, label, icon }: Item) {
  const pathname = usePathname();
  // The visitor log's own tabs count as the log.
  const active = pathname === href || (href !== "/manager" && pathname.startsWith(`${href}/`));
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex h-11 items-center gap-3 rounded-[14px] px-3 text-[15px] font-medium whitespace-nowrap outline-offset-0 transition-colors duration-150 ${
        active ? "bg-navy text-white" : "hover:bg-navy/7"
      }`}
    >
      <NavIcon icon={icon} />
      {label}
    </Link>
  );
}

function NavGroup({ name, items }: { name: string; items: Item[] }) {
  const [open, setOpen] = useState(true);
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex h-11 w-full items-center justify-between rounded-[14px] px-3 text-sm font-semibold text-navy/65"
      >
        {name}
        <ChevronDown
          className={`h-[17px] w-[17px] transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>
      <div
        inert={!open}
        className={`grid transition-[grid-template-rows] duration-[240ms] ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none ${
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        }`}
      >
        <div className="flex min-h-0 flex-col gap-0.5 overflow-hidden">
          {items.map((item) => (
            <NavLink key={item.href} {...item} />
          ))}
        </div>
      </div>
    </div>
  );
}

export function ManagerNav() {
  return (
    <nav aria-label="Main" className="flex flex-1 flex-col gap-3">
      <NavLink {...OVERVIEW} />
      {GROUPS.map((group) => (
        <NavGroup key={group.name} {...group} />
      ))}
      <div className="mt-auto pt-3">
        <NavLink {...SETTINGS} />
      </div>
    </nav>
  );
}

// The same sidebar, folded behind a button where there's no room for it.
export function ManagerMenu({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // Open for one particular page, so arriving at another closes it.
  const [openAt, setOpenAt] = useState<string | null>(null);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpenAt(pathname)}
        aria-label="Menu"
        aria-haspopup="dialog"
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white transition-transform duration-100 active:scale-95"
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>
      <Modal open={openAt === pathname} onClose={() => setOpenAt(null)} label="Menu" place="left" className="bg-bg">
        <div className="relative flex min-h-full flex-col">
          <button
            type="button"
            onClick={() => setOpenAt(null)}
            aria-label="Close menu"
            className="absolute top-4 right-3 flex h-11 w-11 items-center justify-center rounded-full"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
          {children}
        </div>
      </Modal>
    </>
  );
}
