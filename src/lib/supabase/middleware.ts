import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// The public website, and the files search engines ask for.
const WEBSITE = ["/", "/request-a-demo", "/contact", "/privacy", "/terms", "/robots.txt", "/sitemap.xml"];

// Keeps a person's login session valid as they move between pages.
// Without this, sessions would quietly expire and people would get
// signed out at random.
export async function updateSession(request: NextRequest) {
  // The demo is for anyone, runs entirely in the browser and never touches
  // the database, so there is no session to look after.
  if (request.nextUrl.pathname === "/demo") return NextResponse.next({ request });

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
    WEBSITE.includes(request.nextUrl.pathname);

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

  // The main address is the website for a stranger and the app for anyone
  // signed in, who goes straight to their own home screen.
  if (user && request.nextUrl.pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/home";
    const response = NextResponse.rewrite(url, { request });
    supabaseResponse.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
    return response;
  }

  return supabaseResponse;
}
