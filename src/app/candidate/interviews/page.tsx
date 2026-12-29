import { closeOverdueInterviews } from "@/features/interviews/auto-close";
import { currentUser } from "@/lib/session";
import { candidateAvailability, candidateSessions } from "@/features/interviews/service";
import { candidatePublishedInterviewEvaluations } from "@/features/interviews/evaluations";
import { candidateInterviewSharing } from "@/features/interviews/review";
import InterviewSessions from "../../interview-sessions";
import InterviewBooking from "../interview-booking";
import InterviewFeedback from "../interview-feedback";
import styles from "../journey.module.css";

export default async function CandidateInterviews({
  searchParams,
}: {
  searchParams: Promise<{ permissionsPage?: string; booked?: string }>;
}) {
  const user = await currentUser();
  const params = await searchParams;
  const permissionsPage = Math.max(1, Math.min(10000, Math.floor(Number(params.permissionsPage) || 1)));
  // Close overdue interviews once before the parallel reads below.
  await closeOverdueInterviews();
  const [availableSlots, sessions, interviewFeedback, interviewSharing] = await Promise.all([
    candidateAvailability(user.id),
    candidateSessions(user.id),
    candidatePublishedInterviewEvaluations(user.id),
    candidateInterviewSharing(user.id, permissionsPage),
  ]);

  return (
    <>
      <p className="eyebrow">Interviews</p>
      <h1>Your interviews</h1>
      <p className="lead">
        Book a 60-minute interview with a professional. Your score appears
        here once it is checked.
      </p>
      <nav className="candidate-path" aria-label="Interview sections">
        <a href="#your-interviews">Booked</a>
        <a href="#book">Book a time</a>
        <a href="#interview-feedback">Feedback</a>
      </nav>
      <div id="your-interviews" className={styles.section}>
        {params.booked === "1" && (
          <p className={styles.confirmation} role="status">
            Interview time reserved. Your interviewer adds the meeting link here
            before the start. Your scored feedback appears below once it is
            reviewed.
          </p>
        )}
        <InterviewSessions
          sessions={sessions.map((session) => ({
            id: session.id,
            startsAt: session.startsAt.toISOString(),
            status: session.status,
            rescheduleCount: session.rescheduleCount,
            domainName: session.domainName,
            otherParticipant: session.otherParticipant,
            timeZone: session.timeZone,
            canChange: session.canChange,
            canReportNoShow: session.canReportNoShow,
            canStart: session.canStart,
            meetingUrl: session.meetingUrl,
            canManageMeeting: session.canManageMeeting,
          }))}
          rescheduleOptions={availableSlots.map((slot) => ({
            id: slot.id,
            startsAt: slot.startsAt.toISOString(),
            timeZone: slot.timeZone,
            domainName: slot.domain.name,
          }))}
        />
      </div>
      <InterviewBooking
        slots={availableSlots.map((slot) => ({
          id: slot.id,
          domainName: slot.domain.name,
          interviewerName: slot.interviewer.name,
          startsAt: slot.startsAt.toISOString(),
          timeZone: slot.timeZone,
        }))}
      />
      <InterviewFeedback items={interviewFeedback} sharing={interviewSharing} />
    </>
  );
}
