import { currentUser } from "@/lib/session";
import Link from "next/link";
import { candidateProfile } from "@/features/candidate-profile/service";
import { removeCandidateResume, saveCandidateProfile, uploadCandidateResume } from "@/app/actions";
import { ActionForm, ActionSubmit } from "@/app/action-form";
import { projectRubric } from "@/features/interviews/project-rubric";

export default async function CandidateProfilePage() {
  const user = await currentUser();
  const profile = await candidateProfile(user.id);
  const projects = Array.from({ length: 5 }, (_, index) => profile.projects[index] ?? { title: "", description: "", projectUrl: null });

  return (
    <>
      <p className="eyebrow">Candidate profile</p>
      <h1>Give the interview a useful starting point.</h1>
      <p className="lead">Add the education, work and projects you want to discuss. Your profile and résumé are private to you and interviewers assigned to your session.</p>
      <section className="profile-section" aria-labelledby="resume-heading">
        <div>
          <p className="eyebrow">01 · Résumé</p>
          <h2 id="resume-heading">A concise record of your experience</h2>
          <p className="muted">PDF only, up to 5 MB. Your file is private and is never shown to employers.</p>
        </div>
        <div>
          {profile.resumeFileName ? (
            <>
              <p><a href="/api/candidate/profile/resume">{profile.resumeFileName}</a></p>
              <ActionForm action={removeCandidateResume}><ActionSubmit className="secondary">Remove résumé</ActionSubmit></ActionForm>
            </>
          ) : <p className="muted">No résumé uploaded.</p>}
          <ActionForm action={uploadCandidateResume} className="resume-upload">
            <label htmlFor="candidate-resume">Upload résumé (PDF)</label>
            <input id="candidate-resume" name="resume" type="file" accept="application/pdf,.pdf" required />
            <ActionSubmit pendingLabel="Uploading…">Upload PDF</ActionSubmit>
          </ActionForm>
        </div>
      </section>

      <ActionForm action={saveCandidateProfile}>
        <section className="profile-section" aria-labelledby="about-heading">
          <div>
            <p className="eyebrow">02 · About</p>
            <h2 id="about-heading">The context behind your work</h2>
            <p className="muted">Keep it factual and focused on the kind of work you want to discuss.</p>
          </div>
          <div className="profile-fields">
            <label>Display name<input name="displayName" defaultValue={profile.displayName} maxLength={100} required /></label>
            <label>Headline<input name="headline" defaultValue={profile.headline ?? ""} maxLength={120} placeholder="e.g. Computer science student interested in backend systems" /></label>
            <label>Profile summary<textarea name="summary" defaultValue={profile.summary ?? ""} maxLength={2000} rows={5} /></label>
            <label>Portfolio URL<input name="portfolioUrl" type="url" defaultValue={profile.portfolioUrl ?? ""} placeholder="https://…" /></label>
            <label>GitHub URL<input name="githubUrl" type="url" defaultValue={profile.githubUrl ?? ""} placeholder="https://github.com/…" /></label>
          </div>
        </section>

        <section className="profile-section" aria-labelledby="education-heading">
          <div>
            <p className="eyebrow">03 · Education</p>
            <h2 id="education-heading">Where you learned</h2>
            <p className="muted">Education is optional. Add the institution and program relevant to your interview.</p>
          </div>
          <div className="profile-fields profile-fields-inline">
            <label>College or institution<input name="institution" defaultValue={profile.institution ?? ""} maxLength={160} /></label>
            <label>Degree or program<input name="degree" defaultValue={profile.degree ?? ""} maxLength={160} /></label>
            <label>Graduation year<input name="graduationYear" type="number" min={1950} max={2150} defaultValue={profile.graduationYear ?? ""} /></label>
          </div>
        </section>

        <section className="profile-section" aria-labelledby="projects-heading">
          <div>
            <p className="eyebrow">04 · Selected projects</p>
            <h2 id="projects-heading">What you are proud to have built</h2>
            <p><Link href="/candidate/practice/project">Rehearse a saved project</Link></p>
            <details>
              <summary>Prepare for a project review</summary>
              <p>Your profile gives the interviewer context. Your college, number of projects and links carry no points. Here are the questions in the project review template.</p>
              {projectRubric.map(c=><p key={c.title}><strong>{c.title} · {c.weight}%</strong><br/>{c.description}</p>)}
            </details>
            <p className="muted">Choose up to five projects. Explain your contribution and the decisions you would like to discuss.</p>
          </div>
          <div className="profile-projects">
            {projects.map((project, index) => (
              index === 0 ? (
                <fieldset className="project-fields" key={index}>
                  <legend>Project {index + 1}</legend>
                  <label>Project title<input name="projectTitle" defaultValue={project.title} maxLength={120} /></label>
                  <label>What did you build?<textarea name="projectDescription" defaultValue={project.description} maxLength={1000} rows={3} /></label>
                  <label>Project link (optional)<input name="projectUrl" type="url" defaultValue={project.projectUrl ?? ""} placeholder="https://…" /></label>
                </fieldset>
              ) : (
                <details className="additional-project" key={index} open={Boolean(project.title || project.description || project.projectUrl)}>
                  <summary>Project {index + 1}{project.title ? ` · ${project.title}` : " · optional"}</summary>
                  <label>Project title<input name="projectTitle" defaultValue={project.title} maxLength={120} /></label>
                  <label>What did you build?<textarea name="projectDescription" defaultValue={project.description} maxLength={1000} rows={3} /></label>
                  <label>Project link (optional)<input name="projectUrl" type="url" defaultValue={project.projectUrl ?? ""} placeholder="https://…" /></label>
                </details>
              )
            ))}
          </div>
        </section>
        <div className="profile-save"><ActionSubmit pendingLabel="Saving…">Save candidate profile</ActionSubmit></div>
      </ActionForm>
    </>
  );
}
