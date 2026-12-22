# 0066 Keyboard entry into main content

Accepted for local use on 2026-12-14.

At 390 pixels the public header covered part of the heading after activating the skip link. Chromium left focus on the body at both 390 and 1440 pixels.

Keep the native fragment link. Give the main landmark a negative tab index so it receives fragment focus without creating an extra Tab stop. Reserve scroll space for the wrapping header on this target and draw its focus outline inside the viewport.

This works before hydration and avoids a client-side focus handler. The clearance assumes main content immediately follows the header. Repeat the keyboard checks if navigation or layout changes.
