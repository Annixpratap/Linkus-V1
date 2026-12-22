import { AccessError } from "@/features/identity/service";
import { interviewerCandidateResume } from "@/features/candidate-profile/service";
import { currentUser } from "@/lib/session";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ sessionId: string }> }) {
  const user = await currentUser();
  const { sessionId } = await params;
  try {
    const resume = await interviewerCandidateResume(user.id, sessionId);
    const encodedName = encodeURIComponent(resume.fileName);
    return new Response(resume.bytes, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="resume.pdf"; filename*=UTF-8''${encodedName}`,
        "Content-Length": String(resume.bytes.byteLength),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof AccessError) return new Response("Not found", { status: 404 });
    throw error;
  }
}
