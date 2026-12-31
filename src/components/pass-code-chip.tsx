"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { formatPassCode } from "@/lib/visitors";

// A code big enough to read out over the phone, that copies when tapped.
export function PassCodeChip({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard access can be denied; there's nothing useful to do but skip the copy.
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={copied ? "Code copied" : `Copy code ${code.split("").join(" ")}`}
      className="flex items-center gap-3 rounded-full pl-2 transition-transform duration-100 active:scale-[0.97]"
    >
      <span className="font-mono text-[clamp(2.25rem,11vw,2.75rem)] leading-none font-semibold tracking-[-0.02em] whitespace-nowrap">
        {formatPassCode(code)}
      </span>
      <span
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-colors duration-150 ${
          copied ? "bg-accent text-ink" : "bg-well"
        }`}
      >
        {copied ? (
          <Check className="h-5 w-5" strokeWidth={2.5} aria-hidden="true" />
        ) : (
          <Copy className="h-5 w-5" aria-hidden="true" />
        )}
      </span>
    </button>
  );
}
