import { notFound } from "next/navigation";
import { optionalSessionActor } from "@/lib/session";
import { roomAccess } from "@/features/interviews/room";
import { AccessError } from "@/features/identity/service";
import Room from "./room";
export default async function Page({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const actor = await optionalSessionActor();
  if (actor?.source !== "demo") notFound();
  const { sessionId } = await params;
  const access = await roomAccess(actor.user.id, sessionId).catch((e) => {
    if (e instanceof AccessError) notFound();
    throw e;
  });
  return (
    <article>
      <p className="eyebrow">
        {access.domain} · {access.role}
      </p>
      <h1>Interview room</h1>
      <Room id={sessionId} canJoin={access.canJoin} endsAtMs={access.endsAtMs} />
    </article>
  );
}
