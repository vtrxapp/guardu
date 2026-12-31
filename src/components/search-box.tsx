import type { ComponentProps } from "react";
import { Search } from "lucide-react";

// A pill-shaped search field. `tone` is its own colour: stone on a white
// card, white on the page itself.
export function SearchBox({
  label,
  tone = "stone",
  className = "",
  ...input
}: { label: string; tone?: "stone" | "white" } & ComponentProps<"input">) {
  return (
    <div className={`relative ${className}`}>
      <Search
        className="pointer-events-none absolute top-1/2 left-4 h-[18px] w-[18px] -translate-y-1/2 text-navy/65"
        aria-hidden="true"
      />
      <input
        type="search"
        aria-label={label}
        autoComplete="off"
        {...input}
        className={`h-11 w-full rounded-full pr-4 pl-11 text-[15px] outline-none placeholder:text-navy/65 focus:ring-2 focus:ring-navy ${
          tone === "stone" ? "bg-well" : "bg-card"
        }`}
      />
    </div>
  );
}
