import "dotenv/config";
import { db } from "../src/lib/db";
import { createInterviewRubric,publishInterviewRubric } from "../src/features/interviews/rubrics";
import { projectRubric } from "../src/features/interviews/project-rubric";
import { submitInterviewEvaluation,publishInterviewEvaluation } from "../src/features/interviews/evaluations";
import { publishListing } from "../src/features/recruiting/discovery";
import { startAttempt,operateAttempt } from "../src/features/assessments/service";
import { setShare } from "../src/features/results/service";

const samples = [
  ["ai","Leena Rao","Applied AI · Search relevance","I replayed a month of anonymized searches against two ranking models. The smaller model served results in half the time and kept the same top-five recall.",[4,4,3,3]],
  ["ai","Arun Park","AI engineering · Document extraction","I built an invoice reader and routed uncertain fields to a human reviewer. We tested with new suppliers to measure how well it handled unfamiliar layouts.",[3,4,3,3]],
  ["ml","Tara Singh","Machine learning · Forecasting","I rebuilt our bike demand forecast using rolling evaluation windows. The new split exposed a feature that was only available after the prediction date.",[4,3,4,3]],
  ["ml","Omar Wells","ML engineering · Model monitoring","I added drift checks to a demand model. We used replayed data to tune alerts and measured time to detection on delayed labels.",[3,3,4,3]],
  ["devops","Rina Patel","Platform engineering · Reliability","I made our release pipeline roll back on a sustained increase in failed requests. I tested it against a staging service with injected timeouts.",[4,4,4,3]],
  ["devops","Jon Lee","DevOps · Build systems","I used content hashes to cache compiled modules. Rebuilding from an empty cache in CI caught dependencies that the fast path missed.",[3,3,3,4]],
] as const;

async function main(){
  const url=new URL(process.env.DATABASE_URL!);
  if(process.env.NODE_ENV==="production"||process.env.DEMO_AUTH!=="true"||
    !["127.0.0.1","localhost"].includes(url.hostname)||url.pathname!=="/linkus")
    throw Error("Run only in the local synthetic demo.");
  const interviewerId="demo-talent-interviewer";
  for(const [domainId,name,headline,project,marks] of samples){
    const candidateId="demo-talent-"+name.split(" ")[0].toLowerCase();
    for(const [id,display] of [[candidateId,name],[interviewerId,"Demo reviewer"]]){
      await db.user.upsert({where:{id},update:{},create:{id,name:display,email:id+"@example.test",roles:{create:{role:"CANDIDATE"}}}});
    }
    await db.interviewerApplication.upsert({where:{userId_domainId:{userId:interviewerId,domainId}},
      update:{},create:{userId:interviewerId,domainId,status:"APPROVED",years:6,profileUrl:"https://example.test",references:"Synthetic only"}});
    const title="Project interview · Demo";
    let versionId=(await db.interviewRubricVersion.findFirst({where:{rubric:{title,domainId},status:"PUBLISHED"}}))?.id;
    if(!versionId){
      versionId=(await createInterviewRubric("admin",domainId,title,projectRubric)).versionId;
      await publishInterviewRubric("admin",versionId);
    }
    const criteria=await db.interviewRubricCriterion.findMany({where:{versionId},orderBy:{position:"asc"}});
    const startsAt=new Date(Date.now()-(samples.findIndex(row=>row[1]===name)+1)*7200000);
    const session=await db.interviewSession.upsert({where:{id:candidateId},update:{},create:{
      id:candidateId,candidateId,interviewerId,domainId,status:"COMPLETED",startsAt,endsAt:new Date(+startsAt+3600000)}});
    const prior=await db.interviewEvaluation.findFirst({where:{sessionId:session.id}});
    const evaluation=prior??await submitInterviewEvaluation(interviewerId,session.id,versionId,
      criteria.map((c,i)=>({criterionId:c.id,rating:marks[i],observation:"Synthetic interview, for demonstration only."})));
    if(prior?.status!=="PUBLISHED") await publishInterviewEvaluation("admin",evaluation.id);
    if(await db.interviewEvaluationShare.findFirst({where:{evaluationId:evaluation.id}}))continue;
    const attempt=await startAttempt(candidateId,domainId+"-v1");
    const quiz=await operateAttempt(candidateId,attempt.id,"read");
    if(!quiz.resultId){
      const keys=await db.option.findMany({where:{question:{versionId:domainId+"-v1"},correct:true}});
      for(const choice of keys.slice(0,marks[0]+5)) await operateAttempt(candidateId,attempt.id,"save",{questionId:choice.questionId,optionId:choice.id});
    }
    const {resultId}=await operateAttempt(candidateId,attempt.id,"submit");
    await setShare(candidateId,resultId!,"northstar",{grant:true,displayName:name});
    await publishListing(candidateId,{evaluationId:evaluation.id,companies:["northstar"],name,headline,project,quote:"",quizzes:true,consent:true});
  }
  console.log("Synthetic talent directory ready for Northstar.");
}
main().finally(()=>db.$disconnect());
