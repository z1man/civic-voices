import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MessageSquareWarning } from "lucide-react";
import { PREVIEW_ADMIN, PREVIEW_PEOPLE } from "@/app/(dev)/_preview/data";
import { AdminShell } from "@/components/admin/admin-shell";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DataList, DataListItem } from "@/components/shared/data-list";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { UserChip } from "@/components/shared/user-chip";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Admin shell preview", robots: { index: false, follow: false } };

/** Dev-only: the real <AdminShell> with a fake advisor account. */
export default function AdminShellPreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();
  const queue = [
    { id: "q1", title: "My draft op-ed on bike lanes", type: "Writing Lab draft", author: PREVIEW_PEOPLE[2] },
    { id: "q2", title: "Q: How long should an impromptu speech be?", type: "Q&A question", author: PREVIEW_PEOPLE[0] },
  ];
  return (
    <AdminShell user={PREVIEW_ADMIN}>
      <PageHeader
        title="Overview"
        description="Club activity at a glance."
        eyebrow="Admin · Console"
        emoji="bar-chart"
        tone="ink"
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Awaiting approval" value={2} emoji="hourglass" tone="sun" href="/admin/moderation" />
        <StatCard label="Open reports" value={0} emoji="triangular-flag" tone="coral" href="/admin/reports" />
        <StatCard label="Members" value={34} emoji="busts" tone="grape" hint="+3 this month" />
        <StatCard label="Consent pending" value={1} emoji="lock" tone="teal" hint="Under-13 sign-ups" />
      </div>
      <div className="mt-10 grid gap-8 lg:grid-cols-[1.5fr_1fr]">
        <section aria-labelledby="queue-title">
          <h2 id="queue-title" className="mb-4 text-xl">
            Moderation queue
          </h2>
          <DataList aria-label="Moderation queue">
            {queue.map((q) => (
              <DataListItem
                key={q.id}
                title={q.title}
                leading={<UserAvatar avatar={q.author.avatar} />}
                meta={
                  <>
                    <UserChip user={q.author} size="xs" link={false} />
                    <span aria-hidden>·</span>
                    {q.type}
                  </>
                }
                trailing={
                  <>
                    <StatusBadge status="pending" className="hidden md:inline-flex" />
                    <ConfirmDialog
                      title="Hide this post?"
                      description="Members will no longer see it. The author is not notified automatically."
                      confirmLabel="Hide"
                      destructive
                      emoji="shield"
                      onConfirm={async () => {
                        "use server";
                        return { ok: true, message: "Hidden (preview only)." };
                      }}
                      trigger={
                        <Button variant="outline" size="sm">
                          Review
                        </Button>
                      }
                    />
                  </>
                }
              />
            ))}
          </DataList>
        </section>
        <section aria-labelledby="reports-title">
          <h2 id="reports-title" className="mb-4 text-xl">
            Reports
          </h2>
          <EmptyState
            size="sm"
            icon={MessageSquareWarning}
            tone="teal"
            level={3}
            title="No open reports"
            description="When a member reports something, it shows up here for review."
          />
        </section>
      </div>
    </AdminShell>
  );
}
