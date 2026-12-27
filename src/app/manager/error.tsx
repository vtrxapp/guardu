"use client";

import { useEffect } from "react";
import { Button } from "@/components/button";

// Keeps the sidebar in place when a single page can't load its data.
export default function ManagerError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-3 py-16 text-center">
      <h1 className="text-2xl font-semibold tracking-[-0.02em]">This page didn&apos;t load</h1>
      <p className="max-w-sm text-base text-navy/65">
        Check your connection and try again. Nothing has been changed or lost.
      </p>
      <Button onClick={() => retry()} fullWidth={false} className="mt-2">
        Try again
      </Button>
      {error.digest ? <p className="text-sm text-navy/65">Reference: {error.digest}</p> : null}
    </div>
  );
}
