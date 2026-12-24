import type { Metadata } from "next";
import Link from "next/link";
import { Pencil, ThumbsUp } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { REWARDS } from "@/lib/economy";
import { rewardPhrase } from "@/lib/reward-text";
import { plural } from "@/lib/text";
import { formatClub } from "@/lib/time";
import { KindTile } from "@/modules/resources/components/kind-icon";
import { LibraryHeader, ShareButton } from "@/modules/resources/components/library-header";
import { SharingNotice } from "@/modules/resources/components/sharing-notice";
import { KIND_META, STATUS_LABELS, TOPIC_META } from "@/modules/resources/constants";
import { listShared, type SharedResource } from "@/modules/resources/queries";
import { sourceLabel, statusNote } from "@/modules/resources/service";

export const metadata: Metadata = { title: "Shared by you · Resources" };

const day = (date: Date) => formatClub(date, "MMM d, yyyy");

function dates(item: SharedResource): string {
  const parts = [`Shared ${day(item.createdAt)}`];
  if (item.status === "published" && item.publishedAt) parts.push(`approved ${day(item.publishedAt)}`);
  else if (item.editedAt) parts.push(`edited ${day(item.editedAt)}`);
  return parts.join(", ");
}

export default async function Page() {
  const user = await requireUser();
  const items = await listShared(user);
  const canShare = can(user, "content.post");
  const waiting = items.filter((item) => item.status === "pending").length;

  return (
    <>
      <LibraryHeader user={user} title="Shared by you" description="Everything you've sent to the library, and where it stands." />
      <SharingNotice user={user} />
      {items.length > 0 ? (
        <>
          <p role="status" className="mb-4 text-sm text-muted-foreground">
            {plural(items.length, "resource")}
            {waiting > 0 && `, ${waiting} waiting for approval`}
          </p>
          <ul className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
            {items.map((item) => (
              <li key={item.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:gap-4 sm:p-5">
                <div className="flex min-w-0 flex-1 items-start gap-3.5">
                  <KindTile kind={item.kind} topic={item.topic} className="mt-0.5" />
                  <div className="min-w-0">
                    <h2 className="leading-snug font-semibold">
                      <Link href={`/resources/${item.id}`} className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
                        {item.title}
                      </Link>
                    </h2>
                    <p className="mt-0.5 text-sm break-words text-muted-foreground">
                      {[KIND_META[item.kind].label, TOPIC_META[item.topic].label, item.url ? sourceLabel(item) : "Written by you"].join(" · ")}
                    </p>
                    <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
                      <StatusBadge status={item.status} label={STATUS_LABELS[item.status]} />
                      {dates(item)}
                      {item.helpfulCount > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <ThumbsUp aria-hidden className="size-3.5" />
                          {plural(item.helpfulCount, "member")} found it helpful
                        </span>
                      )}
                    </p>
                    {item.status !== "published" && <p className="mt-2 max-w-prose text-sm text-muted-foreground">{statusNote(item.status, true)}</p>}
                  </div>
                </div>
                {canShare && (
                  <Button asChild variant="outline" className="self-start max-sm:ml-[3.125rem]">
                    <Link href={`/resources/${item.id}/edit`}>
                      <Pencil aria-hidden data-icon="inline-start" />
                      Edit<span className="sr-only"> {item.title}</span>
                    </Link>
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <EmptyState
          emoji="handshake"
          tone="leaf"
          title="You haven't shared anything yet"
          description={
            canShare
              ? `Did a page, a video, or your own notes help you learn something? Pass it on. You earn ${rewardPhrase(REWARDS.resource_shared)} when it's approved.`
              : "Resources you share with the club show up here."
          }
          action={
            canShare ? (
              <ShareButton />
            ) : (
              <Button asChild variant="outline" size="lg">
                <Link href="/resources">Browse the library</Link>
              </Button>
            )
          }
        />
      )}
    </>
  );
}
