import "server-only";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { requireUser } from "@/lib/auth/session";
import { LiveAccessError } from "@/modules/live/access";
import { LiveRoom } from "@/modules/live/components/live-room";
import { getLiveSession } from "@/modules/live/queries";
import { sessionIdSchema } from "@/modules/live/validation";

export const metadata: Metadata = { title: "Live quiz room" };

export default async function SessionPage({ params, searchParams }: PageProps<"/live/[sessionId]">) {
  const viewer = await requireUser();
  const [{ sessionId }, search] = await Promise.all([params, searchParams]);
  if (!sessionIdSchema.safeParse(sessionId).success) notFound();
  const initial = await getLiveSession(viewer, sessionId, { projector: search.projector === "1" }).catch((error: unknown) => {
    if (error instanceof LiveAccessError) notFound();
    throw error;
  });
  return (
    <>
      <PageHeader
        title={initial.title}
        description={initial.role === "player" ? "Think at your own pace. Every reveal is a chance to learn something new." :
          initial.role === "projector" ? "Shared screen · no private player progress" : "Your teaching space. Switch to projector mode before sharing your screen."}
        emoji={initial.emoji}
        tone="grape"
        size="compact"
        breadcrumb={[{ label: "Live Quiz", href: "/live" }, { label: initial.role === "player" ? "Your room" : "Host room" }]}
      />
      <LiveRoom key={`${initial.id}:${initial.role}`} initial={initial} />
    </>
  );
}
