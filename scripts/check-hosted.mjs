// Check a running production server the way a TLS proxy reaches it.
// Usage: node scripts/check-hosted.mjs <port> <public origin>
import http from "node:http";

const [port, publicOrigin] = [Number(process.argv[2]), new URL(process.argv[3]).origin];
const call = (method, path, origin) =>
  new Promise((resolve, reject) => {
    const host = new URL(publicOrigin).host;
    const request = http.request(
      {
        host: "127.0.0.1", port, path, method,
        headers: {
          host, "x-forwarded-host": host, "x-forwarded-proto": "https",
          "content-type": "application/json", ...(origin ? { origin } : {}),
        },
      },
      (response) => {
        let body = "";
        response.on("data", (chunk) => (body += chunk));
        response.on("end", () => resolve({ status: response.statusCode, headers: response.headers, body }));
      },
    );
    request.on("error", reject);
    request.end(method === "POST" ? '{"operation":"read"}' : undefined);
  });

for (let i = 0; ; i++) {
  try { await call("GET", "/api/health"); break; } catch (error) {
    if (i === 60) throw error;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
}
const failures = [];
const expect = (name, ok, detail) => {
  console.log(ok ? "ok  " : "FAIL", name, ok ? "" : detail);
  if (!ok) failures.push(name);
};
const health = await call("GET", "/api/health");
expect("health check", health.status === 200, health.status + " " + health.body);
const home = await call("GET", "/");
expect("homepage", home.status === 200, home.status);
expect("HTTPS is remembered", Boolean(home.headers["strict-transport-security"]), "missing header");
const login = await call("GET", "/login");
expect("sign-in is configured", login.status === 200 && !login.body.includes("Sign-in is not configured"), login.status);
expect("demo accounts are absent", !login.body.includes("demo.local"), "demo accounts are listed");
const own = await call("POST", "/api/attempts/none", publicOrigin);
expect("quiz saves from the site pass the origin check", own.status !== 403, own.status + " " + own.body);
const foreign = await call("POST", "/api/attempts/none", "https://evil.example");
expect("quiz saves from other sites are refused", foreign.status === 403, foreign.status);
process.exitCode = failures.length ? 1 : 0;
