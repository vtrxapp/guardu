import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SIGN_IN_URL, SITE_URL } from "@/lib/addresses";
import { NoScripts } from "./no-scripts";
import { Rises } from "./scene";
import { SiteFooter } from "./site-footer";
import { SiteNav } from "./site-nav";
import "./site.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Vaultex: visitor access for gated estates", template: "%s | Vaultex" },
  description:
    "Residents invite visitors with a code, guards check it at the gate, and managers see who came, when and for which house.",
  openGraph: {
    type: "website",
    siteName: "Vaultex",
    locale: "en_GB",
    images: [{ url: "/site/share.png", width: 1200, height: 630, alt: "A scale model of an estate gate, with a lime line leading to one lit home." }],
  },
  // Phones offer to install the app, not the website.
  manifest: null,
  appleWebApp: null,
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#10130f" };

// The public website. The app's own pages don't use any of this.
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="site always-light flex flex-1 flex-col text-navy">
      <NoScripts />
      <a href="#main" className="absolute -top-20 left-4 z-50 rounded-full bg-white px-5 py-3 font-medium focus:top-3">
        Skip to the content
      </a>
      <SiteNav signInUrl={SIGN_IN_URL} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
      <Rises />
    </div>
  );
}
