# ADR 0015: Set baseline browser security headers

Date: 2026-11-26 (Asia/Calcutta)
Status: accepted for local and production-build response defaults; deployment-specific policy remains open.

## Context

P1-07 calls for security headers. The project had no Next.js configuration file or global response header policy. The application does not currently need camera, microphone, or geolocation browser access. Its hosting origin and TLS termination are not selected.

## Decision

Set `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and a `Permissions-Policy` denying camera, microphone, and geolocation on all routes using the supported Next.js `headers()` configuration.

Do not set HSTS until production TLS termination and domain ownership are known. Do not add a Content Security Policy in this slice: the application uses framework hydration and inline styles, and its Google Fonts stylesheet/font hosts need an explicit reviewed policy. Revisit CSP and trusted proxy/origin settings when hosting is selected. Phase 2 interview media would require an explicit Permissions-Policy update.

## Alternatives

- Apply headers only in a proxy: unnecessary for static response headers and introduces a new request-processing path.
- Set HSTS for all environments now: rejected because the production TLS/proxy/domain deployment is not established; HSTS on an incorrectly configured production host can prevent recovery in browsers.
- Add a permissive CSP with broad inline allowances: rejected because it can create false assurance and does not meaningfully constrain scripts.

## Consequences

The browser cannot frame pages or use the denied device APIs, and MIME/referrer handling is constrained. HTTP headers were inspected from the production build locally. The exact hosted proxy behavior and CSP remain unverified; this does not close P1-07 or authorize deployment.
