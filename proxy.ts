import { NextResponse, type NextRequest } from "next/server";
import sitemap from "@/app/sitemap";

const publicPaths = new Set(sitemap().map(({ url }) => new URL(url).pathname));
const streamedIconPath = /^(\/[a-z0-9/-]*)(?::|%3[aA])[a-z0-9]{1,7}(?:(?::|%3[aA])[0-2])?$/;

export function proxy(request: NextRequest) {
  if (request.method !== "GET" && request.method !== "HEAD") return NextResponse.next();

  // Vinext emitted the page path, a base-36 hash, and sometimes an icon index.
  const match = streamedIconPath.exec(request.nextUrl.pathname);
  if (!match || !publicPaths.has(match[1])) return NextResponse.next();

  const destination = request.nextUrl.clone();
  destination.pathname = match[1];
  return NextResponse.redirect(destination, 308);
}

export const config = {
  matcher: "/([a-z0-9/-]*(?::|%3[aA])[a-z0-9]{1,7}(?:(?::|%3[aA])[0-2])?)",
};
