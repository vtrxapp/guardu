import type { Metadata, Viewport } from "next";
import { Geist_Mono, Onest } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import { OfflineBanner } from "@/components/offline-banner";
import { ServiceWorkerRegistration } from "@/components/service-worker-registration";
import { ToastProvider } from "@/components/toast-provider";
import { ToastFromQuery } from "@/components/toast-from-query";
import { THEME_SCRIPT } from "@/lib/theme";

const onest = Onest({
  variable: "--font-onest",
  subsets: ["latin"],
});

// Access codes only, so it isn't worth preloading on every page.
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});

export const metadata: Metadata = {
  title: "Vaultex",
  description: "Estate visitor access system",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon.ico" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black",
    title: "Vaultex",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#10130f",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The script adds the theme before React takes over, hence the suppressing.
    <html lang="en" className={`${onest.variable} ${geistMono.variable} h-full`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col font-sans antialiased">
        <ToastProvider>
          <Suspense fallback={null}>
            <ToastFromQuery />
          </Suspense>
          <ServiceWorkerRegistration />
          <OfflineBanner />
          {children}
        </ToastProvider>
      </body>
    </html>
  );
}
