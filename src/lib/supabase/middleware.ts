import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { addressKind, isWebsitePage, rightAddress } from "@/lib/addresses";

// Keeps a person's login session valid as they move between pages.
// Without this, sessions would quietly expire and people would get
// signed out at random.
export async function updateSession(request: NextRequest) {
  const host = request.headers.get("host");
  const { pathname, search } = request.nextUrl;

  const elsewhere = rightAddress(host, pathname);
  if (elsewhere) return NextResponse.redirect(`${elsewhere}${pathname}${search}`);

  // Nobody signs in on the website's own address. The demo is for anyone, runs
  // entirely in the browser and never touches the database. Neither has a
  // session to look after, so both still open when the database is down.
  if (addressKind(host) === "website" || pathname === "/demo") return NextResponse.next({ request });

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const { data: { user } } = await supabase.auth.getUser();

  const isAuthRoute = request.nextUrl.pathname.startsWith("/login");
  // /auth/confirm completes a password reset link before a session exists
  // yet, so it has to stay reachable while signed out.
  const isPublicRoute =
    isAuthRoute ||
    request.nextUrl.pathname.startsWith("/auth/") ||
    isWebsitePage(host, pathname);

  if (!user && !isPublicRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  if (user && isAuthRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  // The front page is the app for anyone signed in, who goes straight to their
  // own home screen.
  if (user && request.nextUrl.pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/home";
    const response = NextResponse.rewrite(url, { request });
    supabaseResponse.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
    return response;
  }

  return supabaseResponse;
}
