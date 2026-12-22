import { z } from "zod";

export type TranscriptLine = { speaker: "Candidate" | "Interviewer"; text: string };

// The whole transcript as the candidate approves it for employers: accepted
// corrections applied, both speakers labelled by role only. Returns null while
// any correction is pending or when the worker has no complete transcript.
export function fullTranscript(report: unknown): TranscriptLine[] | null {
  const parsed = z.object({
    role:z.literal("candidate"),
    lines:z.array(z.object({speaker:z.string(),text:z.string()})).min(1).max(2000),
    corrections:z.record(z.string(),z.object({status:z.string(),wording:z.string()})),
  }).safeParse(report);
  if (!parsed.success) return null;
  const {lines,corrections} = parsed.data;
  if (Object.values(corrections).some(c => c.status === "pending")) return null;
  const result = lines.flatMap((line,index):TranscriptLine[] => {
    if (line.speaker !== "candidate" && line.speaker !== "interviewer") return [];
    const correction = corrections[index];
    const text = (correction?.status === "accepted" ? correction.wording : line.text).trim().slice(0,2000);
    return text ? [{speaker:line.speaker === "candidate" ? "Candidate" : "Interviewer",text}] : [];
  });
  return result.length ? result : null;
}
