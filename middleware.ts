import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const OWNER_PREFIX = "/owner";

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname === OWNER_PREFIX || pathname.startsWith(`${OWNER_PREFIX}/`)) {
    return new NextResponse("Not Found", { status: 404 });
  }

  const secret = process.env.OWNER_PATH;
  if (secret && (pathname === `/${secret}` || pathname.startsWith(`/${secret}/`))) {
    const url = req.nextUrl.clone();
    url.pathname = OWNER_PREFIX + pathname.slice(secret.length + 1);
    const res = NextResponse.rewrite(url);
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next|favicon.ico).*)"],
};
