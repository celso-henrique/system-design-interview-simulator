import { NextResponse, type NextRequest } from "next/server";
import { isAllowedRequest } from "@/lib/security";

export function proxy(request: NextRequest) {
  if (!isAllowedRequest({ method: request.method, host: request.headers.get("host"), origin: request.headers.get("origin"), pathname: request.nextUrl.pathname })) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }
  return NextResponse.next();
}
export const config = { matcher: ["/api/:path*", "/auth/:path*"] };
