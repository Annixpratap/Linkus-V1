import { expect, test, vi } from "vitest";
import { sameRequestOrigin } from "../src/lib/request-origin";

function check(host: string, origin?: string) {
  const headers = new Headers({ host });
  if (origin) headers.set("origin", origin);
  return sameRequestOrigin(new Request("http://localhost:3100/api/attempts/example", { headers }));
}

test("local JSON writes require the browser's literal loopback authority and protocol", () => {
  for (const host of ["localhost:3100", "127.0.0.1:3100"]) {
    expect(check(host, "http://" + host)).toBe(true);
    expect(check(host, "https://" + host)).toBe(false);
    expect(check(host, "http://localhost:3000")).toBe(false);
    expect(check(host)).toBe(false);
  }
  expect(check("127.0.0.1:3100", "http://localhost:3100")).toBe(false);
  expect(check("localhost:3100", "http://127.0.0.1:3100")).toBe(false);
  expect(check("other.example:3100", "http://other.example:3100")).toBe(false);
  expect(check("localhost:3000", "http://localhost:3000")).toBe(false);
});

test("a hosted deployment accepts only its configured public address", () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("APP_ORIGIN", "https://app.example.com/");
  try {
    expect(check("app.example.com", "https://app.example.com")).toBe(true);
    // The internal listener and lookalikes are not the public address.
    for (const origin of ["http://localhost:3100", "http://app.example.com", "https://app.example.com.evil.example", "https://evil.example", "null"])
      expect(check("app.example.com", origin)).toBe(false);
    expect(check("app.example.com")).toBe(false);
  } finally {
    vi.unstubAllEnvs();
  }
});

test("production retains the request URL origin check", () => {
  vi.stubEnv("NODE_ENV", "production");
  try {
    expect(check("127.0.0.1:3100", "http://127.0.0.1:3100")).toBe(false);
    expect(check("localhost:3100", "http://localhost:3100")).toBe(true);
  } finally {
    vi.unstubAllEnvs();
  }
});
