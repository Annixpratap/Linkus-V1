import { z } from "zod";

// The one public address of a hosted deployment, such as https://app.example.com.
// Behind a TLS proxy the server cannot derive it from the request.
export function appOrigin() {
  const value = process.env.APP_ORIGIN;
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.hostname === "localhost" ? url.origin : null;
  } catch {
    return null;
  }
}

// A monitored address. Production accepts privacy requests only when it is set.
export function privacyContact() {
  const parsed = z.email().safeParse(process.env.PRIVACY_CONTACT_EMAIL?.trim());
  return parsed.success ? parsed.data : null;
}
