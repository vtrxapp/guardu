"use client";

import { useEffect } from "react";

export default function Error({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 bg-bg px-6 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/logo.svg" alt="Vaultex" width={200} height={40} />
      <h1 className="mt-2 text-[28px] leading-tight font-semibold tracking-[-0.03em] text-navy">Something went wrong</h1>
      <p className="max-w-sm text-base text-navy/65">
        Please try again. If this keeps happening, check your connection or contact your
        estate manager.
      </p>
      {error.digest ? <p className="text-sm text-navy/65">Reference: {error.digest}</p> : null}
      <button
        type="button"
        onClick={() => retry()}
        className="flex h-14 items-center justify-center rounded-full bg-accent px-7 text-lg font-semibold text-navy transition-transform duration-100 active:scale-[0.98]"
      >
        Try again
      </button>
    </main>
  );
}
