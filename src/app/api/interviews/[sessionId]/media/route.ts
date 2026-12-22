import { optionalSessionActor } from "@/lib/session";
import { sameRequestOrigin } from "@/lib/request-origin";
import { mediaRequest } from "@/features/interviews/room";
import { AccessError } from "@/features/identity/service";
import { ZodError } from "zod";
type Context = { params: Promise<{ sessionId: string }> };
async function handle(req: Request, ctx: Context) {
  const actor = await optionalSessionActor();
  if (actor?.source !== "demo") return new Response(null, { status: 404 });
  const url = new URL(req.url);
  const post = req.method === "POST";
  if (
    post &&
    (!sameRequestOrigin(req) ||
      req.headers.get("content-type") !== "application/json" ||
      !(Number(req.headers.get("content-length") ?? Infinity) <= 100000))
  )
    return new Response(null, { status: 403 });
  try {
    const op = url.searchParams.get("track");
    if (!post && op !== "candidate" && op !== "interviewer")
      return new Response(null, { status: 400 });
    const result = await mediaRequest(
      actor.user.id,
      (await ctx.params).sessionId,
      post ? await req.json() : { op },
      req.headers.get("range"),
    );
    const headers = new Headers({
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });
    for (const h of [
      "content-type",
      "content-range",
      "content-length",
      "accept-ranges",
    ]) {
      const v = result.headers.get(h);
      if (v) headers.set(h, v);
    }
    return result.ok
      ? new Response(result.body, { status: result.status, headers })
      : new Response(null, { status: result.status });
  } catch (e) {
    return new Response(null, {
      status:
        e instanceof AccessError
          ? 404
          : e instanceof SyntaxError || e instanceof ZodError
            ? 400
            : 503,
    });
  }
}
export { handle as GET, handle as POST };
