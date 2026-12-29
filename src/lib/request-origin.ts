import { appOrigin } from "@/lib/app-config";

// NextURL normalizes numeric loopback hosts to localhost. The browser keeps
// the literal authority in Origin, so retain Host for these two dev URLs.
export function sameRequestOrigin(request: Request) {
  const url = new URL(request.url);
  const origin = request.headers.get("origin");
  // Compare with the configured address: behind a TLS proxy request.url names
  // the internal listener, never the address in the browser.
  const configured = appOrigin();
  if (process.env.NODE_ENV === "production" && configured) return origin === configured;
  if (process.env.NODE_ENV !== "production" && url.hostname === "localhost") {
    const authority = request.headers.get("host");
    const suffix = url.port ? ":" + url.port : "";
    if (authority !== "localhost" + suffix && authority !== "127.0.0.1" + suffix)
      return false;
    return origin === url.protocol + "//" + authority;
  }
  return origin === url.origin;
}
