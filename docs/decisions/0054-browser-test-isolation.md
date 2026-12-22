# ADR 0054 · Keep browser verification separate from the demo

Accepted for local development on 2026-12-13 (Asia/Calcutta).

The demo and browser tests previously needed the same Next development lock. Stopping the demo interrupted manual review. Playwright now launches a loopback-only server on 127.0.0.1 port 3100 with a fixed ignored .next-e2e output folder. The normal demo keeps .next and port 3000. Both servers use the same source tree and Next may regenerate next-env.d.ts. The isolated output is disposable. Never keep fixtures there.

Use the repository test scripts. The runner uses a fresh temporary authentication secret and clears Clerk keys in its child processes. The Playwright configuration requires local linkus_e2e. The browser runner never reuses an existing server. The optional local recording worker is shared, with distinct synthetic session IDs. No live user data or external login is needed.

The numeric loopback URL exposed a bug in quiz saves and media calls. Next.js normalizes the request URL hostname to localhost but the browser sends the literal origin. For a normalized localhost URL in development, require Host to match either localhost or 127.0.0.1 with the URL port, then require the browser origin to match that exact authority and protocol. Merely allowing both origins regardless of Host would accept requests between distinct origins. Production still compares against the request URL origin. Hosted proxy and origin policy review remains open.
