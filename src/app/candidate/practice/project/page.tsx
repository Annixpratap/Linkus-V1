import Link from "next/link";
import { notFound } from "next/navigation";
import { currentUser } from "@/lib/session";
import { AccessError } from "@/features/identity/service";
import { practiceProjects } from "@/features/practice/service";
import Rehearsal from "./rehearsal";

export default async function ProjectPractice() {
  const user = await currentUser();
  const projects = await practiceProjects(user.id).catch((error) => {
    if (error instanceof AccessError) notFound();
    throw error;
  });
  return (
    <article>
      <p className="eyebrow">
        <Link href="/candidate/practice">Private practice</Link> · Project
        interview
      </p>
      <h1>Walk through a project.</h1>
      <p className="lead">
        Rehearse four questions and review your own evidence. Answers stay on
        this page, carry no points and disappear on refresh.
      </p>
      <Rehearsal projects={projects} />
    </article>
  );
}
