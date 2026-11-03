import { NextResponse, type NextRequest } from "next/server";

// Must match the backend's COOKIE_NAME (backend/app/config.py). The cookie is httpOnly, so
// only its presence is checked here; the API still verifies it, and the app shell handles a
// 401 (expired cookie) by logging out.
const SESSION_COOKIE = "vb_session";
const AUTH_PAGES = new Set(["/login", "/signup"]);

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const signedIn = request.cookies.has(SESSION_COOKIE);

  if (AUTH_PAGES.has(pathname)) {
    return signedIn ? NextResponse.redirect(new URL("/", request.url)) : NextResponse.next();
  }
  if (!signedIn) {
    const login = new URL("/login", request.url);
    if (pathname !== "/") login.searchParams.set("next", pathname + search);
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
}

export const config = {
  // Everything except the API/audio proxies, Next internals, public files, the styleguide and
  // the placement exam (guests take it before signing up, F2).
  matcher: ["/((?!api/|audio/|_next/|styleguide|placement|favicon\\.ico|.*\\.[a-z0-9]+$).*)"],
};
