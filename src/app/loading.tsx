import { LogoBadge } from "@/components/logo";
import { ThreeDotLoader } from "@/components/three-dot-loader";

// Shown by Next.js while the root page (or any route without its own
// loading.tsx) is doing server-side work - the auth check and redirect on
// "/" in particular. Without this, opening the app showed a blank flash
// (the OS splash, then a blank white page) before anything branded
// appeared; this closes that gap with the same logo a person already
// sees on the login and error pages.
export default function RootLoading() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 bg-bg px-6 text-center">
      <LogoBadge className="h-7" />
      <span className="text-navy/40">
        <ThreeDotLoader />
      </span>
    </main>
  );
}
