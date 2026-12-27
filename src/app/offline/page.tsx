import Link from "next/link";

export default function OfflinePage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 bg-bg px-6 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/logo.svg" alt="Vaultex" width={200} height={40} />
      <h1 className="mt-2 text-[28px] leading-tight font-semibold tracking-[-0.03em] text-navy">You&apos;re offline</h1>
      <p className="max-w-sm text-base text-navy/65">
        Vaultex needs an internet connection to check codes, create passes, and load the log.
        Check your signal or Wi-Fi, then try again.
      </p>
      <Link
        href="/"
        className="flex h-14 items-center justify-center rounded-full bg-accent px-7 text-lg font-semibold text-navy transition-transform duration-100 active:scale-[0.98]"
      >
        Try again
      </Link>
    </main>
  );
}
