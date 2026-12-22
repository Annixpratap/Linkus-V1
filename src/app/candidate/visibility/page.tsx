import Link from "next/link";
import { currentUser } from "@/lib/session";
import { discoveryOptions,availableQuotes,availableTranscript } from "@/features/recruiting/discovery";
import { candidateProfile } from "@/features/candidate-profile/service";
import { evaluationAccess } from "@/features/candidate-profile/journey";
import { ActionForm,ActionSubmit } from "@/app/action-form";
import { listInterview,setInterviewEvaluationShare } from "@/app/actions";

const PROJECT_LIMIT=900;

function StopSharing({grantId,label,children}:{grantId:string;label:string;children:string}){
  return <ActionForm action={setInterviewEvaluationShare}>
    <input type="hidden" name="grant" value="false"/><input type="hidden" name="grantId" value={grantId}/>
    <ActionSubmit className="secondary" pendingLabel="Stopping…" ariaLabel={label}>{children}</ActionSubmit>
  </ActionForm>;
}

export default async function Visibility({searchParams}:{searchParams:Promise<{review?:string;project?:string}>}){
  const user=await currentUser();
  const params=await searchParams;
  const [{reviews,selected,companies,profile,live},{projects}]=await Promise.all([
    discoveryOptions(user.id,params.review),
    candidateProfile(user.id),
  ]);
  const [quotes,transcript,access]=selected ? await Promise.all([
    availableQuotes(user.id,selected.id),
    availableTranscript(user.id,selected.id),
    evaluationAccess(user.id,selected.id),
  ]):[[],null,[]];
  const projectIndex=Math.min(Math.max(0,Math.floor(Number(params.project)||0)),Math.max(0,projects.length-1));
  const project=projects[projectIndex];
  const projectText=project ? `${project.title}\n${project.description}`.slice(0,PROJECT_LIMIT):"";
  const reviewQuery=selected ? `review=${encodeURIComponent(selected.id)}&`:"";
  const scored=(revision:number)=>revision>1?" · Updated score":"";
  return <div className="visibility">
    <Link href="/candidate">← Workspace</Link>
    <h1>Get discovered by hiring teams</h1>
    <p className="lead">Choose a scored interview and the companies you want to reach. Your most recent listed interview sets your rank within each field and scoring guide. Tied scores share a rank.</p>
    <p>Listing puts you on a company’s leaderboard, so its recruiters can find you and ask whether you are interested in a role. Sending a report privately, from Interview feedback in your workspace, only lets that one company view it.</p>
    {live.length>0 && <section className="divider" aria-labelledby="listings-heading">
      <h2 id="listings-heading">Where you are listed</h2>
      <p className="small muted">Stopping a listing removes you from that company’s leaderboard and also ends their access to the report.</p>
      {live.map(item=><div className="row divider" key={item.id}>
        <div style={{overflowWrap:"anywhere",minWidth:0}}><strong>{item.organization.name} · {item.evaluation.session.domain.name}</strong>
          <p>{item.displayName} · {item.listingHeadline}{scored(item.evaluation.revision)}</p></div>
        <StopSharing grantId={item.id} label={`Stop listing with ${item.organization.name} · ${item.evaluation.session.domain.name}`}>Stop listing</StopSharing>
      </div>)}
    </section>}
    {!selected ? <section className="divider"><h2>Start with a professional interview</h2>
      <p>After your interview is scored and checked, you can list it here. Mock interviews stay private.</p>
      <Link className="button" href="/candidate#book">Find an interview time</Link>
    </section>:<>
      <section className="divider"><h2>Choose your interview</h2>
      {reviews.map(r=><p key={r.id}><Link aria-current={r.id===selected.id?"page":undefined} href={`/candidate/visibility?review=${encodeURIComponent(r.id)}`}>
        {r.session.domain.name} · {r.rubricVersion.rubric.title} · {r.session.startsAt.toLocaleDateString("en-GB",{timeZone:"UTC"})} · {Number(r.score)}/100{scored(r.revision)}{r.id===selected.id?" · Selected":""}
      </Link></p>)}</section>
      <section className="divider"><h2>{selected.session.domain.name} · {Number(selected.score)}/100</h2>
      <p>Companies see your ratings, your score and the details below. Edit the text to describe the project you discussed. Leave out contact details and confidential information.</p>
      {access.length>0 && <div className="divider">
        <h3>Companies that already have this report</h3>
        <p className="small muted">They are not offered below. To change how one of them sees you, stop sharing first, then list again.</p>
        {access.map(grant=><div className="row divider" key={grant.id}>
          <div style={{overflowWrap:"anywhere",minWidth:0}}><strong>{grant.organization.name}</strong>
            <p className="small">{grant.displayName} · {grant.listedAt ? "Listed on their leaderboard":"Sent privately"}</p></div>
          <StopSharing grantId={grant.id} label={`Stop sharing with ${grant.organization.name} · ${grant.displayName}`}>Stop sharing</StopSharing>
        </div>)}
      </div>}
      {companies.length===0?<p>No other companies are available.</p>:<ActionForm key={selected.id+"-"+projectIndex} action={listInterview}>
        <input type="hidden" name="evaluationId" value={selected.id}/>
        <label>Display name<input name="name" required minLength={2} maxLength={100} defaultValue={profile?.displayName ?? user.name}/></label>
        <label>Role and specialty<input name="headline" required minLength={3} maxLength={140} defaultValue={profile?.headline ?? ""} placeholder="Machine learning engineer · Forecasting"/></label>
        {projects.length>1 && <nav aria-label="Fill from a saved project" className="small">
          Fill from a saved project:{" "}
          {projects.map((p,i)=><span key={i}>{i>0 && " · "}{i===projectIndex
            ? <strong aria-current="true">{p.title}</strong>
            : <Link href={`/candidate/visibility?${reviewQuery}project=${i}`} scroll={false}>{p.title}</Link>}</span>)}
        </nav>}
        <label>Project and your contribution<textarea name="project" rows={5} minLength={10} maxLength={PROJECT_LIMIT} required defaultValue={projectText}/></label>
        {projects.length===0 && <p className="small muted"><Link href="/candidate/profile">Add a project to your profile</Link> to fill this in for you.</p>}
        {quotes.length>0 && <label>Optional excerpt from your interview
          <select name="quote"><option value="">Keep my transcript private</option>
            {quotes.map((text,i)=><option value={text} key={i}>{text}</option>)}
          </select>
          A selected line from your own audio stays on this listing after the recording expires. Removing the listing removes this copy.
        </label>}
        {transcript ? <details><summary>Full transcript · {transcript.length} lines</summary>
          <ol className="transcript">{transcript.map((line,i)=><li key={i}><strong>{line.speaker}</strong> {line.text}</li>)}</ol>
        </details>:<p className="small muted">Your full transcript can be published once it is ready and every correction you suggested has been reviewed. Transcripts are available for 24 hours after the interview.</p>}
        {transcript && <label className="row-start"><input type="checkbox" name="transcript"/>Publish this full transcript to the selected companies. They will see both sides of the conversation exactly as shown above.</label>}
        <fieldset><legend>Who can find you?</legend>
          {companies.map(c=><label className="row-start" key={c.id}><input type="checkbox" name="company" value={c.id}/>{c.name}</label>)}
        </fieldset>
        <label className="row-start"><input type="checkbox" name="quizzes"/>Link my current {selected.session.domain.name} quiz reports already shared with each company, even under other display names.</label>
        <label className="row-start"><input type="checkbox" name="consent" required/>List this profile and interview score on the selected companies’ leaderboards. They can ask if I’m interested in a role.</label>
        <p className="small muted">Your résumé, private feedback, recordings and practice sessions remain private. Your transcript stays private unless you publish it above. Editing your profile later does not change this copy.</p>
        <ActionSubmit pendingLabel="Publishing…">List my profile</ActionSubmit>
      </ActionForm>}</section>
    </>}
  </div>;
}
