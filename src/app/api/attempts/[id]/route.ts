import { currentUser } from "@/lib/session";
import { operateAttempt } from "@/features/assessments/service";
import { AccessError } from "@/features/identity/service";
import { NextRequest, NextResponse } from "next/server";
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  // JSON endpoints enforce same-origin writes; server actions have Next.js origin checks.
  if (request.headers.get("origin") !== request.nextUrl.origin)
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const user = await currentUser();
  try {
    const { id } = await context.params;
    const body = await request.json();
    if (!["save", "submit", "read"].includes(body.operation))
      return NextResponse.json({ error: "Invalid operation" }, { status: 400 });
    const result = await operateAttempt(
      user.id,
      id,
      body.operation,
      body.answer,
    );
    return NextResponse.json(result, {
      status: result.rejectedEdit ? 409 : 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof AccessError
            ? error.message
            : "Unable to process request",
      },
      { status: error instanceof AccessError ? 404 : 400 },
    );
  }
}
