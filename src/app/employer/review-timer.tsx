"use client";
import { useEffect, useRef } from "react";
import { startEvidenceReview } from "@/app/actions";

// Starts the time-to-shortlist measure the first time a recruiter opens a
// profile, replacing the explicit "Start timed review" button. Renders nothing.
export function ReviewTimer({ grant, kind }: { grant: string; kind: "quiz" | "interview" }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const details = ref.current?.closest("details");
    if (!details) return;
    let sent = false;
    const onToggle = () => {
      if (!details.open || sent) return;
      sent = true;
      void startEvidenceReview(kind, grant).catch(() => {});
    };
    details.addEventListener("toggle", onToggle);
    return () => details.removeEventListener("toggle", onToggle);
  }, [grant, kind]);
  return <span ref={ref} hidden />;
}
