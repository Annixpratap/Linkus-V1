import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { AccessError, requireRole } from "@/features/identity/service";
import { InterviewInputError } from "@/features/interviews/service";
import { mediaRequest } from "@/features/interviews/room";
import { membership, publishedEvaluation } from "./service";
import { fullTranscript, type TranscriptLine } from "./transcript";

const id = z.string().min(1).max(128);
const listing = z.object({
  evaluationId: id, companies: z.array(id).min(1, "Choose at least one company.").max(100),
  name: z.string().trim().min(2).max(100),
  headline: z.string().trim().min(3).max(140),
  project: z.string().trim().min(10).max(900),
  quote: z.string().trim().max(600),
  quizzes: z.boolean(), transcript: z.boolean(), consent: z.literal(true),
});

function eligible(candidateId: string) {
  return { ...publishedEvaluation, score: { not: null },
    session: { ...publishedEvaluation.session, candidateId, status: "COMPLETED" } };
}

export async function discoveryOptions(userId: string, evaluationId?: string) {
  await requireRole(userId, "CANDIDATE");
  const reviews = await db.interviewEvaluation.findMany({
    where: eligible(userId), orderBy: { publishedAt: "desc" },
    select: { id:true, revision:true, score:true,
      session:{select:{id:true, startsAt:true, domain:{select:{name:true}}}},
      rubricVersion:{select:{number:true,rubric:{select:{title:true}}}},
      shares:{where:{revokedAt:null},select:{organizationId:true}},
    },
  });
  const selected = reviews.find(r => r.id === evaluationId) ?? reviews[0];
  const companies = await db.organization.findMany({
    where:{ active:true, id:{notIn:selected?.shares.map(s => s.organizationId) ?? []} },
    orderBy:{name:"asc"},select:{id:true,name:true},take:100,
  });
  const profile = await db.candidateProfile.findUnique({
    where:{userId},select:{displayName:true,headline:true,
      projects:{select:{title:true,description:true},orderBy:{position:"asc"},take:1}},
  });
  const live = await db.interviewEvaluationShare.findMany({
    where:{candidateId:userId,revokedAt:null,listedAt:{not:null}},
    select:{id:true,displayName:true,listingHeadline:true,organization:{select:{name:true}},
      evaluation:{select:{revision:true,session:{select:{domain:{select:{name:true}}}}}}},
    orderBy:{listedAt:"desc"},
  });
  return {reviews,selected,companies,profile,live};
}

// Only the candidate may republish their own words, never an interviewer turn.
export function candidateLines(report: unknown) {
  const parsed = z.object({
    role:z.literal("candidate"),
    lines:z.array(z.object({speaker:z.string(),text:z.string()})),
    corrections:z.record(z.string(),z.object({status:z.string(),wording:z.string()})),
  }).safeParse(report);
  if (!parsed.success) return [];
  return parsed.data.lines.flatMap((line,index) => {
    const correction = parsed.data.corrections[index];
    if (line.speaker !== "candidate" || correction?.status === "pending") return [];
    const text = (correction?.status === "accepted" ? correction.wording : line.text).trim();
    return text && text.length <= 600 ? [text] : [];
  });
}

async function readReport(userId:string, evaluationId:string) {
  await requireRole(userId,"CANDIDATE");
  const review = await db.interviewEvaluation.findFirst({
    where:{id:evaluationId,...eligible(userId)}, select:{sessionId:true},
  });
  if (!review) throw new AccessError();
  try {
    const response = await mediaRequest(userId, review.sessionId, {op:"read"}, null);
    return response.ok ? await response.json() as unknown : null;
  } catch { return null; }
}

export async function availableQuotes(userId:string, evaluationId:string) {
  return candidateLines(await readReport(userId,evaluationId));
}

export async function availableTranscript(userId:string, evaluationId:string) {
  return fullTranscript(await readReport(userId,evaluationId));
}

export async function publishListing(userId:string,input:unknown) {
  const data = listing.parse(input);
  await requireRole(userId,"CANDIDATE");
  if (data.quote && !(await availableQuotes(userId,data.evaluationId)).includes(data.quote))
    throw new InterviewInputError("This excerpt is unavailable. Refresh and choose another line.");
  const transcript = data.transcript ? await availableTranscript(userId,data.evaluationId) : null;
  if (data.transcript && !transcript)
    throw new InterviewInputError("Your transcript is unavailable or has corrections awaiting review. Publish without it or try again after review.");
  await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    await tx.$queryRaw`SELECT s.id FROM "InterviewSession" s JOIN "InterviewEvaluation" e ON e."sessionId" = s.id WHERE e.id = ${data.evaluationId} AND s."candidateId" = ${userId} FOR UPDATE OF s`;
    const review = await tx.interviewEvaluation.findFirst({
      where:{id:data.evaluationId,...eligible(userId)},
      select:{session:{select:{domainId:true}}},
    });
    const actor = await tx.user.findFirst({where:{id:userId,active:true,roles:{some:{role:"CANDIDATE"}}},select:{id:true}});
    if (!review || !actor) throw new AccessError();
    const companies = await tx.organization.findMany({
      where:{id:{in:data.companies},active:true},select:{id:true},
    });
    if (companies.length !== data.companies.length) throw new AccessError();
    const [clock] = await tx.$queryRaw<{now:Date}[]>`SELECT clock_timestamp() AS now`;
    const quizzes = data.quizzes ? await tx.resultShare.findMany({
      where:{organizationId:{in:data.companies},revokedAt:null,
        result:{published:true,sharingExpiresAt:{gt:clock.now},attempt:{userId,
          version:{assessment:{domainId:review.session.domainId}}}}},
      select:{grantId:true,organizationId:true},
    }) : [];
    for (const {id:organizationId} of companies) {
      const grant = await tx.interviewEvaluationShare.create({data:{
        candidateId:userId,grantedById:userId,evaluationId:data.evaluationId,organizationId,
        displayName:data.name,listedAt:clock.now,listingHeadline:data.headline,
        listingProject:data.project,listingQuote:data.quote || null,
        listingTranscript:transcript ?? Prisma.DbNull,
        listingQuizGrants:quizzes.filter(q=>q.organizationId===organizationId).map(q=>q.grantId),
      }});
      await tx.auditEvent.create({data:{actorId:userId,action:"INTERVIEW_LISTED",
        targetId:grant.id,detail:organizationId}});
    }
  });
}

export async function leaderboard(userId:string,domainId?:string,page=1,saved=false) {
  await requireRole(userId,"EMPLOYER");
  const offset = (z.number().int().min(1).max(10000).parse(page)-1)*20;
  return db.$transaction(async tx => {
    const where = {
      listedAt:{not:null}, revokedAt:null, organization:membership(userId),
      owner:{active:true,roles:{some:{role:"CANDIDATE"}}},
      evaluation:{...publishedEvaluation,score:{not:null},
        session:{...publishedEvaluation.session,status:"COMPLETED"}},
    };
    // Read every listing visible to this recruiter once: the same rows give
    // the per-domain candidate counts for navigation and the ranked groups.
    const entries = await tx.interviewEvaluationShare.findMany({
      where,select:{id:true,candidateId:true,organizationId:true,shortlistedAt:true,evaluation:{select:{
        score:true,rubricVersionId:true,session:{select:{domainId:true}},
      }}},orderBy:[{evaluation:{session:{startsAt:"desc"}}},{id:"asc"}],
    });
    const domains:Record<string,number> = {};
    const seen = new Set<string>();
    // Choose the most recent listed interview in each comparable group before
    // ranking. Never compare different employers, domains or rubric versions.
    const groups = new Map<string,Map<string,typeof entries[number]>>();
    for(const row of entries) {
      const domain = row.evaluation.session.domainId;
      const person = JSON.stringify([domain,row.candidateId]);
      if (!seen.has(person)) { seen.add(person); domains[domain] = (domains[domain] ?? 0) + 1; }
      if (domainId && domain !== domainId) continue;
      const key = JSON.stringify([domain,row.organizationId,row.evaluation.rubricVersionId]);
      const group = groups.get(key) ?? new Map();
      if (!group.has(row.candidateId)) group.set(row.candidateId,row);
      groups.set(key,group);
    }
    const ranked = [...groups.values()].flatMap(group=>{
      const sorted = [...group.values()].sort((a,b)=>Number(b.evaluation.score)-Number(a.evaluation.score));
      let rank=1;
      return sorted.map((item,index)=>{
        if(index && Number(item.evaluation.score)!==Number(sorted[index-1].evaluation.score)) rank=index+1;
        return {id:item.id,rank,of:sorted.length,saved:item.shortlistedAt!==null};
      });
    });
    // Ranks are computed across the whole group before the shortlist filter,
    // so a shortlisted candidate keeps their place among comparable peers.
    const visible = saved ? ranked.filter(item=>item.saved) : ranked;
    const slice = visible.slice(offset,offset+20);
    // Sibling relations in one select are fetched concurrently on the
    // transaction's single connection, which pg deprecates. Read them in
    // sequence and assemble the same shape.
    const shares = await tx.interviewEvaluationShare.findMany({
      where:{...where,id:{in:slice.map(item=>item.id)}},
      select:{id:true,organizationId:true,candidateId:true,displayName:true,listingHeadline:true,
        listingProject:true,listingQuote:true,listingTranscript:true,listingQuizGrants:true,contactStatus:true,
        shortlistedAt:true,listedAt:true,evaluationId:true,organization:{select:{name:true}}},
    });
    const evaluationIds = shares.map(share=>share.evaluationId);
    const evaluations = await tx.interviewEvaluation.findMany({
      where:{id:{in:evaluationIds}},
      select:{id:true,score:true,revision:true,rubricVersionId:true,
        session:{select:{startsAt:true,domainId:true,domain:{select:{name:true}}}}},
    });
    const versions = await tx.interviewRubricVersion.findMany({
      where:{id:{in:evaluations.map(e=>e.rubricVersionId)}},
      select:{id:true,number:true,rubric:{select:{title:true}}},
    });
    const ratings = await tx.interviewEvaluationRating.findMany({
      where:{evaluationId:{in:evaluationIds}},
      orderBy:{criterion:{position:"asc"}},
      select:{evaluationId:true,rating:true,criterion:{select:{id:true,title:true,weight:true}}},
    });
    const profiles = shares.map(({evaluationId,...share})=>{
      const evaluation = evaluations.find(e=>e.id===evaluationId)!;
      const version = versions.find(v=>v.id===evaluation.rubricVersionId)!;
      return {...share,evaluation:{score:evaluation.score,revision:evaluation.revision,
        rubricVersionId:evaluation.rubricVersionId,session:evaluation.session,
        rubricVersion:{number:version.number,rubric:version.rubric},
        ratings:ratings.filter(r=>r.evaluationId===evaluationId).map(({rating,criterion})=>({rating,criterion}))}};
    });
    const [clock] = await tx.$queryRaw<{now:Date}[]>`SELECT clock_timestamp() AS now`;
    const quizzes = await tx.resultShare.findMany({
      where:{grantId:{in:profiles.flatMap(p=>p.listingQuizGrants)},organization:membership(userId),
        revokedAt:null,result:{published:true,sharingExpiresAt:{gt:clock.now}}},
      select:{grantId:true,organizationId:true,resultId:true,result:{select:{percentage:true,
        attempt:{select:{userId:true,version:{select:{number:true,assessment:{select:{domainId:true,title:true}}}}}}}}},
    });
    return {domains,total:visible.length,hasMore:visible.length>offset+20,items:slice.map(({id,rank,of})=>{
      const {candidateId,organizationId,listingQuizGrants,listingTranscript,...profile}=profiles.find(p=>p.id===id)!;
      const transcript = (listingTranscript as TranscriptLine[] | null) ?? [];
      return {...profile,transcript,rank,of,quizzes:quizzes.filter(q=>listingQuizGrants.includes(q.grantId) &&
        q.organizationId===organizationId && q.result.attempt.userId===candidateId &&
        q.result.attempt.version.assessment.domainId===profile.evaluation.session.domainId)
        .map(q=>({grant:q.grantId,resultId:q.resultId,percentage:q.result.percentage,
          title:q.result.attempt.version.assessment.title,version:q.result.attempt.version.number}))};
    })};
  },{isolationLevel:"RepeatableRead"});
}
