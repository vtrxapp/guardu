"use client";

const TONES = {
  light: { track: "bg-card", thumb: "bg-chosen", on: "text-chosen-ink", off: "text-navy/65" },
  dark: { track: "bg-white/10", thumb: "bg-white", on: "text-ink", off: "text-white/75" },
};

// A short row of either/or choices with one thumb that slides between them,
// so the eye can follow what changed.
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  tone = "light",
  size = "md",
  disabled,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** "dark" when it sits on an ink surface. */
  tone?: "light" | "dark";
  size?: "sm" | "md";
  disabled?: boolean;
}) {
  const colors = TONES[tone];
  const index = options.findIndex((o) => o.value === value);

  return (
    <div
      role="group"
      aria-label={label}
      className={`relative grid rounded-full p-1 ${colors.track}`}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-y-1 left-1 rounded-full transition-transform duration-[280ms] ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none ${colors.thumb}`}
        style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${index * 100}%)` }}
      />
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          disabled={disabled}
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={`relative rounded-full font-semibold ${size === "sm" ? "h-11 text-[15px]" : "h-12 text-[17px]"} transition-colors duration-200 ${
            option.value === value ? colors.on : colors.off
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
