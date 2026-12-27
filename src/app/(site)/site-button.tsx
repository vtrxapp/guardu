import Link from "next/link";
import type { ReactNode } from "react";

const LOOKS = {
  go: "bg-accent text-navy hover:bg-[#bfe92f]",
  ink: "bg-navy text-white hover:bg-navy/85",
  line: "text-white ring-1 ring-white/45 ring-inset hover:bg-white/10",
  inkline: "text-navy ring-1 ring-navy/45 ring-inset hover:bg-navy/10",
};

export function SiteButton({
  href,
  look = "go",
  className = "",
  children,
}: {
  href: string;
  look?: keyof typeof LOOKS;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`inline-flex min-h-13 items-center justify-center rounded-full px-7 text-[17px] font-medium whitespace-nowrap transition-[background-color,scale] duration-150 active:scale-[0.98] ${LOOKS[look]} ${className}`}
    >
      {children}
    </Link>
  );
}
