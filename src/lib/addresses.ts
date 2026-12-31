// Vaultex has two addresses, both served by this one project: the public
// website, and the app people sign in to. Written here rather than read from
// a setting or a request, because password reset emails link to the app.
export const SITE_URL = "https://vaultexplatform.vercel.app";
export const APP_URL = "https://vaultexapp.vercel.app";

// Where the app lived first. It keeps working: phones that installed it there
// are still signed in there, and get their notifications there.
const FIRST_APP_URL = "https://guardu-iqhm.vercel.app";

const hostOf = (url: string) => new URL(url).host;
const APP_HOSTS = [APP_URL, FIRST_APP_URL].map(hostOf);

// The demo isn't in either list: it is the same page on both.
const WEBSITE_ONLY = ["/request-a-demo", "/contact", "/privacy", "/terms", "/sitemap.xml"];
const APP_ONLY = ["/login", "/home", "/resident", "/guard", "/manager", "/settings", "/reset-password", "/auth"];

// Anything else, such as a preview or your own computer, is "both": the
// website for a stranger and the app once they sign in.
export function addressKind(host: string | null): "website" | "app" | "both" {
  if (host === hostOf(SITE_URL)) return "website";
  return host && APP_HOSTS.includes(host) ? "app" : "both";
}

// The address a page belongs at, when that isn't the one it was asked for on.
export function rightAddress(host: string | null, pathname: string): string | null {
  const kind = addressKind(host);
  if (kind === "website" && APP_ONLY.some((page) => pathname === page || pathname.startsWith(`${page}/`))) return APP_URL;
  if (kind === "app" && WEBSITE_ONLY.includes(pathname)) return SITE_URL;
  return null;
}

// What anyone can open without signing in, besides the sign-in pages.
export function isWebsitePage(host: string | null, pathname: string): boolean {
  if (pathname === "/robots.txt") return true;
  return addressKind(host) === "both" && (pathname === "/" || WEBSITE_ONLY.includes(pathname));
}

// Where a password reset email should lead. The link only works on the address
// it was asked for from, but a request can claim any address it likes, so only
// our own are believed. Anything else gets the app's.
export function resetLinkOrigin(host: string | null): string {
  if (host && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return `http://${host}`;
  return host && APP_HOSTS.includes(host) ? `https://${host}` : APP_URL;
}

// For links from the website to the app. Previews sign in where they are.
// Only right on the server: hand it to anything that runs in the browser.
export const SIGN_IN_URL = process.env.VERCEL_ENV === "production" ? `${APP_URL}/login` : "/login";
