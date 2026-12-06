import type { Metadata } from "next";
import Link from "next/link";
import { Bot, Pencil, Plus } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Markdown } from "@/components/shared/markdown";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { formatClub } from "@/lib/time";
import { cn } from "@/lib/utils";
import { NoAccess } from "@/modules/admin/components/no-access";
import { AiBadge, NoticePill, UpdateKindBadge } from "@/modules/feedback/components/badges";
import { UpdateControls } from "@/modules/feedback/components/update-controls";
import { listUpdatesForStaff } from "@/modules/feedback/queries";
import { ADMIN_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Updates · Feedback" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/feedback")!;

export default async function UpdatesPage({ searchParams }: PageProps<"/admin/feedback/updates">) {
  const viewer = await requireUser();
  if (!can(viewer, "feedback.manage")) return <NoAccess item={nav} />;
  const saved = (await searchParams).saved;
  const updates = await listUpdatesForStaff(viewer);
  const newButton = (
    <Button asChild>
      <Link href="/admin/feedback/updates/new">
        <Plus aria-hidden data-icon="inline-start" />
        New update
      </Link>
    </Button>
  );

  return (
    <>
      <PageHeader
        eyebrow="You said, we did"
        title="Updates"
        description="Short posts about fixes and features that came from member feedback. Members read them on What's new; linked members are thanked with a notification."
        emoji="megaphone"
        tone="teal"
        breadcrumb={[{ label: "Feedback", href: "/admin/feedback" }, { label: "Updates" }]}
        actions={newButton}
      />
      {updates.length ? (
        <div className="grid max-w-4xl gap-4">
          {updates.map((update) => (
            <article
              key={update.id}
              className={cn(
                "rounded-xl bg-card p-5 shadow-xs ring-1 sm:p-6",
                saved === update.id ? "ring-2 ring-primary" : update.status === "draft" ? "ring-sun/50" : "ring-foreground/8",
              )}
            >
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <UpdateKindBadge kind={update.kind} />
                {update.status === "draft" ? <NoticePill tone="sun">Draft</NoticePill> : <NoticePill tone="leaf">Published</NoticePill>}
                {update.authorKind === "agent" && <AiBadge label="Drafted by AI" />}
                <span>
                  {update.publishedAt ? `Published ${formatClub(update.publishedAt, "MMM d, yyyy")}` : `Edited ${formatClub(update.updatedAt, "MMM d, yyyy")}`}
                  {update.createdByName ? ` · by ${update.createdByName}` : ""}
                </span>
              </div>
              <h2 className="mt-3 font-display text-xl leading-snug font-semibold">{update.title}</h2>
              <div className="mt-2 line-clamp-4 text-muted-foreground">
                <Markdown source={update.body} size="sm" />
              </div>
              {update.items.length > 0 && (
                <p className="mt-3 flex flex-wrap gap-1.5 text-xs">
                  {update.items.map((item) => (
                    <Link key={item.number} href={`/admin/feedback/${item.number}`} className="rounded-full bg-muted px-2 py-0.5 font-mono hover:bg-muted/70" title={item.title}>
                      #{item.number}
                    </Link>
                  ))}
                </p>
              )}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-4">
                <Button asChild variant="ghost" size="sm" className="-ml-2">
                  <Link href={`/admin/feedback/updates/${update.id}`}>
                    <Pencil aria-hidden data-icon="inline-start" />
                    Edit
                  </Link>
                </Button>
                <UpdateControls id={update.id} status={update.status} linkedCount={update.linkedCount} />
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          emoji="megaphone"
          tone="teal"
          title="No updates yet"
          description="When you fix a bug or ship an idea, write a short post so members see their feedback mattered. The AI dev assistant can draft them for you."
          action={newButton}
        >
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <Bot aria-hidden className="size-3.5" />
            AI drafts always wait for your review.
          </p>
        </EmptyState>
      )}
    </>
  );
}
