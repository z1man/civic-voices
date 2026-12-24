import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { getSetting } from "@/lib/settings";
import { writeDeniedReason } from "@/modules/blog/access";
import { sharingBlockedReason } from "@/modules/writing/access";
import { DraftEditor } from "@/modules/writing/components/draft-editor";
import { FinishedPiece } from "@/modules/writing/components/finished-piece";
import { getMyDraft } from "@/modules/writing/queries";
import { displayTitle, parsePanel } from "@/modules/writing/service";

const load = cache(async (draftId: string) => {
  const user = await requireUser();
  return { user, draft: await getMyDraft(user, draftId) };
});

export async function generateMetadata({ params }: PageProps<"/writing/[draftId]">): Promise<Metadata> {
  const { draft } = await load((await params).draftId);
  return { title: draft ? `${displayTitle(draft.snapshot.title)} · Writing Lab` : "Writing Lab" };
}

export default async function DraftPage({ params, searchParams }: PageProps<"/writing/[draftId]">) {
  const { user, draft } = await load((await params).draftId);
  if (!draft) notFound();
  const initialPanel = parsePanel((await searchParams).panel);
  if (draft.stage === "finished") return <FinishedPiece key={draft.id} draft={draft} blogBlocked={writeDeniedReason(user)} initialPanel={initialPanel} />;
  return (
    <DraftEditor
      key={draft.id}
      draft={draft}
      sharingBlocked={sharingBlockedReason(user)}
      // Moderators' own clean pieces go live at once (see `screenContent`).
      needsApproval={!can(user, "content.moderate") && (await getSetting("premoderation"))}
      initialPanel={initialPanel}
    />
  );
}
