"use client";

import Link, { useLinkStatus } from "next/link";
import { ThreeDotLoader } from "@/components/three-dot-loader";

function Label({ children }: { children: string }) {
  const { pending } = useLinkStatus();
  return pending ? <ThreeDotLoader /> : children;
}

export function ShowMore({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      scroll={false}
      replace
      className="mx-2 flex h-12 items-center justify-center rounded-full text-[15px] font-semibold text-success hover:bg-navy/5"
    >
      <Label>{label}</Label>
    </Link>
  );
}
