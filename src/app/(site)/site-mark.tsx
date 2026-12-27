// The gate mark in one colour, whichever the text around it is.
export function SiteMark({ className }: { className?: string }) {
  return (
    <svg viewBox="4 7 92 86" className={className} fill="currentColor" stroke="currentColor" strokeWidth="6" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 13 32 25 45.5 87 10 53Z" />
      <path d="M90 13 68 25 54.5 87 90 53Z" />
    </svg>
  );
}
