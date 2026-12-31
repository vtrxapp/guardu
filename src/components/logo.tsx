import type { CSSProperties } from "react";

// The Vaultex logo for dark backgrounds, in pieces so it can move: the two
// gate leaves, then the seven letters. The right leaf and the second half of
// the name are lime, everywhere. Lime can't be read on a light background, so
// on those the logo sits on ink: use LogoBadge or LogoMarkBadge.
//
// It's drawn finished. The "logo-" classes give globals.css something to
// move; see "the logo" there. `still` leaves them off, for screens people see
// all day. The same drawing is in public/brand/logo-on-dark.svg and
// public/offline.html, which can't use this one.
const LETTERS = [
  "M104.8 60.08 90 17.92H102.24L112.32 50.96L122.32 17.92H134.64L119.84 60.08Z",
  "M148.4 60.64Q145.52 60.64 142.84 59.88Q140.16 59.12 138.08 57.52Q136 55.92 134.8 53.52Q133.6 51.12 133.6 47.92Q133.6 43.6 135.36 41Q137.12 38.4 140.08 37.04Q143.04 35.68 146.92 35.2Q150.8 34.72 154.96 34.72H161.04Q161.04 32.4 160.2 30.6Q159.36 28.8 157.68 27.8Q156 26.8 153.36 26.8Q151.68 26.8 150.16 27.24Q148.64 27.68 147.6 28.48Q146.56 29.28 146.24 30.56H134.88Q135.36 27.04 137.12 24.52Q138.88 22 141.48 20.4Q144.08 18.8 147.24 18.04Q150.4 17.28 153.76 17.28Q159.92 17.28 163.88 19.6Q167.84 21.92 169.8 26.4Q171.76 30.88 171.76 37.36V60.08H161.68L161.52 54.64Q159.52 57.44 157 58.72Q154.48 60 152.16 60.32Q149.84 60.64 148.4 60.64ZM150.96 51.76Q153.76 51.76 156.08 50.64Q158.4 49.52 159.76 47.6Q161.12 45.68 161.12 43.28V42.24H151.76Q150.56 42.24 149.32 42.44Q148.08 42.64 147.04 43.12Q146 43.6 145.36 44.48Q144.72 45.36 144.72 46.96Q144.72 48.56 145.56 49.64Q146.4 50.72 147.84 51.24Q149.28 51.76 150.96 51.76Z",
  "M195.6 60.64Q186.32 60.64 181.32 55.88Q176.32 51.12 176.32 41.52V17.92H187.52V40.72Q187.52 43.6 188.36 45.8Q189.2 48 190.96 49.28Q192.72 50.56 195.6 50.56Q198.72 50.56 200.4 49.2Q202.08 47.84 202.72 45.56Q203.36 43.28 203.36 40.72V17.92H214.56V41.52Q214.56 51.52 209.56 56.08Q204.56 60.64 195.6 60.64Z",
  "M219.28 60.08V3.44H230.48V60.08Z",
  "M252.56 60.64Q245.44 60.64 242.04 56.64Q238.64 52.64 238.64 45.68V27.92H232.32V17.92H238.64V6.56H249.84V17.92H262.64V27.92H249.84V43.36Q249.84 45.44 250.36 46.96Q250.88 48.48 252.12 49.32Q253.36 50.16 255.52 50.16Q257.44 50.16 258.76 49.56Q260.08 48.96 260.96 48.24L264.48 56.88Q262.8 58.24 260.76 59.08Q258.72 59.92 256.64 60.28Q254.56 60.64 252.56 60.64Z",
  "M284.4 60.64Q277.76 60.64 273.12 58Q268.48 55.36 266 50.52Q263.52 45.68 263.52 39.2Q263.52 32.64 266.08 27.72Q268.64 22.8 273.32 20Q278 17.2 284.4 17.2Q289.2 17.2 292.84 18.8Q296.48 20.4 299 23.28Q301.52 26.16 302.76 29.96Q304 33.76 303.92 38.16Q303.92 39.28 303.84 40.32Q303.76 41.36 303.52 42.4H274.64Q274.88 44.8 276 46.8Q277.12 48.8 279.16 49.96Q281.2 51.12 284.24 51.12Q286.24 51.12 287.92 50.68Q289.6 50.24 290.8 49.28Q292 48.32 292.48 47.04H303.52Q302.48 51.76 299.64 54.8Q296.8 57.84 292.8 59.24Q288.8 60.64 284.4 60.64ZM293.2 34.56Q293.12 32.4 292.12 30.52Q291.12 28.64 289.16 27.48Q287.2 26.32 284.16 26.32Q281.12 26.32 279.08 27.52Q277.04 28.72 276.04 30.6Q275.04 32.48 274.88 34.56Z",
  "M302.4 60.08 317.12 38.56 303.12 17.92H316.16L324.48 31.2L332.64 17.92H345.28L331.2 38.8L346.24 60.08H333.2L324 46.24L314.88 60.08Z",
];

// The first letter in lime.
const LIME_FROM = 4;

type Props = { className?: string; label?: string; still?: boolean };

// Give it a label unless the name is already said beside it.
const spoken = (label?: string) => (label ? { role: "img", "aria-label": label } : { "aria-hidden": true });

function Leaves({ still }: { still?: boolean }) {
  return (
    <>
      <path className={still ? "" : "logo-left"} d="M10 13 32 25 45.5 87 10 53Z" stroke="currentColor" />
      <path className={`${still ? "" : "logo-right"} fill-accent stroke-accent`} d="M90 13 68 25 54.5 87 90 53Z" />
    </>
  );
}

export function LogoMark({ className = "", label, still }: Props) {
  return (
    <svg viewBox="4 7 92 86" className={`logo ${className}`} fill="currentColor" strokeWidth="6" strokeLinejoin="round" {...spoken(label)}>
      <Leaves still={still} />
    </svg>
  );
}

export function Logo({ className = "", label, still }: Props) {
  return (
    <svg viewBox="4 2 343 62" className={`logo ${className}`} fill="currentColor" {...spoken(label)}>
      <g transform="scale(0.7)" strokeWidth="6" strokeLinejoin="round">
        <Leaves still={still} />
      </g>
      {LETTERS.map((letter, index) => (
        <path key={index} d={letter} className={`${still ? "" : "logo-letter"} ${index >= LIME_FROM ? "fill-accent" : ""}`} style={{ "--i": index } as CSSProperties} />
      ))}
    </svg>
  );
}

// For light backgrounds. The size goes on the logo itself, e.g. "h-5".
export function LogoBadge({ className = "h-5", still }: { className?: string; still?: boolean }) {
  return (
    <span className="inline-flex w-fit shrink-0 rounded-full bg-solid px-4 py-2.5 text-white">
      <Logo label="Vaultex" still={still} className={`w-auto ${className}`} />
    </span>
  );
}

export function LogoMarkBadge() {
  return (
    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] bg-solid text-white">
      <LogoMark label="Vaultex" still className="h-6 w-auto" />
    </span>
  );
}
