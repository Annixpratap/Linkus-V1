import { cache } from "react";
import { closeOverdueInterviews } from "@/features/interviews/auto-close";
import { eligibleInterviewEvaluations } from "@/features/interviews/evaluations";

// Request-scoped so the layout and the page share one auto-close pass and one
// evaluation read instead of repeating them.
export const closeOverdue = cache(closeOverdueInterviews);
export const evaluationsFor = cache(eligibleInterviewEvaluations);
