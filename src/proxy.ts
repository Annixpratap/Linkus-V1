import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { appOrigin } from "@/lib/app-config";
import { clerkConfigured } from "@/lib/clerk-config";

const origin = appOrigin();
const clerk = clerkConfigured
  ? clerkMiddleware(origin ? { authorizedParties: [origin] } : {})
  : null;

// The host probes /api/health without a session or a public Host header.
export default function proxy(request: NextRequest, event: NextFetchEvent) {
  if (!clerk || request.nextUrl.pathname === "/api/health") return NextResponse.next();
  return clerk(request, event);
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
