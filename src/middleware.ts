import { jwtVerify } from "jose";
import { NextResponse, type NextRequest } from "next/server";

const COOKIE_NAME = "classroom-session";

function getSecret() {
  return new TextEncoder().encode(
    process.env.APP_SESSION_SECRET || "dev-classroom-session-secret",
  );
}

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (!path.startsWith("/professor") && !path.startsWith("/aluno")) {
    return NextResponse.next();
  }

  const token = request.cookies.get(COOKIE_NAME)?.value;
  if (!token) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  try {
    const verified = await jwtVerify(token, getSecret());
    const role = verified.payload.role;

    if (path.startsWith("/professor") && role !== "teacher") {
      return NextResponse.redirect(new URL("/login?error=session-professor", request.url));
    }
    if (path.startsWith("/aluno") && role !== "student") {
      return NextResponse.redirect(new URL("/login?error=session-aluno", request.url));
    }

    return NextResponse.next();
  } catch {
    return NextResponse.redirect(new URL("/login", request.url));
  }
}

export const config = {
  matcher: ["/professor/:path*", "/aluno/:path*"],
};
