import Link from "next/link";
import { notFound } from "next/navigation";
import { AccessError } from "@/features/identity/service";
import { interviewerCandidateProfile } from "@/features/candidate-profile/service";
import { currentUser } from "@/lib/session";

export default async function InterviewCandidateProfile({ params }: { params: Promise<{ sessionId: string }> }) {
  const user = await currentUser();
  const { sessionId } = await params;
  let candidate;
  try {
    candidate = await interviewerCandidateProfile(user.id, sessionId);
  } catch (error) {
    if (error instanceof AccessError) notFound();
    throw error;
  }
  const profile = candidate.profile;
  return (
    <article className="interview-profile">
      <p className="eyebrow">Interview preparation · Candidate profile</p>
      <h1>{candidate.candidateName}</h1>
      <p className="lead">Candidate-provided context for your assigned interview. Use it to understand their interests and choose useful follow-up questions.</p>
      {profile?.resumeFileName && <p><a className="button" href={`/api/professional/interviews/${encodeURIComponent(sessionId)}/resume`}>Download résumé (PDF)</a></p>}
      {!profile && <section><p className="muted">This candidate has not completed a profile yet.</p></section>}
      {profile && (
        <>
          <section>
            <p className="eyebrow">About</p>
            {profile.headline && <h2>{profile.headline}</h2>}
            {profile.summary ? <p>{profile.summary}</p> : <p className="muted">No profile summary provided.</p>}
            {(profile.institution || profile.degree || profile.graduationYear) && (
              <p className="muted">{[profile.degree, profile.institution, profile.graduationYear].filter(Boolean).join(" · ")}</p>
            )}
            <div className="row-start">
              {profile.githubUrl && <a href={profile.githubUrl} target="_blank" rel="noreferrer">GitHub</a>}
              {profile.portfolioUrl && <a href={profile.portfolioUrl} target="_blank" rel="noreferrer">Portfolio</a>}
            </div>
          </section>
          <section>
            <p className="eyebrow">Selected projects</p>
            {profile.projects.length ? profile.projects.map((project, index) => (
              <article className="interview-project" key={`${index}-${project.title}`}>
                <h2>{project.title}</h2>
                <p>{project.description}</p>
                {project.projectUrl && <a href={project.projectUrl} target="_blank" rel="noreferrer">View project</a>}
              </article>
            )) : <p className="muted">No projects provided.</p>}
          </section>
        </>
      )}
      <p><Link href="/professional">Return to interviewer workspace</Link></p>
    </article>
  );
}
