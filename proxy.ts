import { NextResponse, type NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  const protectedPath =
    request.nextUrl.pathname.startsWith("/dashboard") ||
    request.nextUrl.pathname.startsWith("/documents") ||
    request.nextUrl.pathname.startsWith("/tutor");
  if (!protectedPath) {
    return NextResponse.next();
  }

  if (!request.cookies.has("studybuddy_session")) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/documents/:path*", "/tutor/:path*"],
};
