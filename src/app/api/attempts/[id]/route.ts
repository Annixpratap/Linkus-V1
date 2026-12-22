import { currentUser } from "@/lib/session";
import { sameRequestOrigin } from "@/lib/request-origin";
import { operateAttempt } from "@/features/assessments/service";
import { AccessError } from "@/features/identity/service";
import { NextRequest, NextResponse } from "next/server";
import { z, ZodError } from "zod";

const MAX_REQUEST_BYTES = 16 * 1024;
const operationInput = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("read") }).strict(),
  z.object({ operation: z.literal("submit") }).strict(),
  z.object({
    operation: z.literal("save"),
    answer: z.object({
      questionId: z.string().min(1).max(128),
      optionId: z.string().min(1).max(128),
    }).strict(),
  }).strict(),
]);

class RequestTooLargeError extends Error {}
class UnsupportedMediaTypeError extends Error {}

async function readBoundedJson(request: Request): Promise<unknown> {
  const contentLength = request.headers.get("content-length");
  if (contentLength !== null) {
    if (!/^\d+$/.test(contentLength)) throw new SyntaxError("Invalid content length");
    if (Number(contentLength) > MAX_REQUEST_BYTES) throw new RequestTooLargeError();
  }
  if (request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json") {
    throw new UnsupportedMediaTypeError();
  }
  if (!request.body) throw new SyntaxError("Missing JSON body");

  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > MAX_REQUEST_BYTES) {
      await reader.cancel();
      throw new RequestTooLargeError();
    }
    text += decoder.decode(value, { stream: true });
  }
  text += decoder.decode();
  return JSON.parse(text);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const startedAt = performance.now();
  let operation: "read" | "save" | "submit" | undefined;
  const respond = (body: unknown, status: number, headers?: HeadersInit) => {
    if (operation === "save" || operation === "submit") {
      console.info("attempt_submission", {
        operation,
        status,
        outcome: status < 400 ? "success" : status < 500 ? "rejected" : "error",
        durationMs: Math.round(performance.now() - startedAt),
      });
    }
    return NextResponse.json(body, { status, headers });
  };
  // JSON endpoints enforce same-origin writes; server actions have Next.js origin checks.
  if (!sameRequestOrigin(request))
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const user = await currentUser();
  try {
    const { id } = await context.params;
    let body: unknown;
    try {
      body = await readBoundedJson(request);
    } catch (error) {
      if (error instanceof RequestTooLargeError) {
        return respond({ error: "Request body exceeds the 16 KiB limit." }, 413);
      }
      if (error instanceof UnsupportedMediaTypeError) {
        return respond({ error: "Content-Type must be application/json." }, 415);
      }
      return respond({ error: "Request body must contain valid JSON." }, 400);
    }
    const parsed = operationInput.safeParse(body);
    if (!parsed.success) {
      return respond({ error: "Invalid attempt request." }, 400);
    }
    const requestData = parsed.data;
    operation = requestData.operation;
    const result = await operateAttempt(
      user.id,
      id,
      requestData.operation,
      requestData.operation === "save" ? requestData.answer : undefined,
    );
    return respond(result, result.rejectedEdit ? 409 : 200, { "Cache-Control": "no-store" });
  } catch (error) {
    if (!(error instanceof AccessError) && !(error instanceof ZodError)) {
      console.error("attempt_api_unexpected_error", {
        operation: operation ?? "unvalidated",
        errorName: error instanceof Error ? error.name : "UnknownError",
      });
    }
    return respond(
      {
        error: error instanceof AccessError
          ? error.message
          : error instanceof ZodError
            ? error.issues[0]?.message ?? "Invalid request"
            : "Unable to process request",
      },
      error instanceof AccessError ? 404 : error instanceof ZodError ? 400 : 500,
    );
  }
}
