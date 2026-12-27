import { ThreeDotLoader } from "@/components/three-dot-loader";

// Shown by Next.js while the signed-in home page (or any app route without
// its own loading.tsx) is doing server-side work - the auth check and
// redirect in particular. It's in the (app) group so the public website
// never opens on it. Without this, opening the app showed a blank flash
// (the OS splash, then a blank white page) before anything branded
// appeared; this closes that gap with the same logo a person already
// sees on the login and error pages.
export default function RootLoading() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 bg-bg px-6 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/logo.svg" alt="Vaultex" width={220} height={44} />
      <span className="text-navy/40">
        <ThreeDotLoader />
      </span>
    </main>
  );
}
