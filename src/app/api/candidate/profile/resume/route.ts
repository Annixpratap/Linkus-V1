import { AccessError } from "@/features/identity/service";
import { candidateResumeForOwner } from "@/features/candidate-profile/service";
import { currentUser } from "@/lib/session";

export const runtime = "nodejs";

export async function GET() {
  const user = await currentUser();
  try {
    const resume = await candidateResumeForOwner(user.id);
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
