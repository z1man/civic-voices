import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Bot, Megaphone, TriangleAlert, Users } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { UserChip } from "@/components/shared/user-chip";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { TEXT_FLAG_LABELS, type TextFlag } from "@/lib/moderation/filter";
import { NoAccess } from "@/modules/admin/components/no-access";
import { FeedbackStatusBadge, KindBadge, NoticePill } from "@/modules/feedback/components/badges";
import { ContextList } from "@/modules/feedback/components/context-list";
import { Conversation } from "@/modules/feedback/components/conversation";
import { DeleteFeedbackButton } from "@/modules/feedback/components/delete-feedback-button";
import { ReplyForm } from "@/modules/feedback/components/reply-form";
import { StatusForm } from "@/modules/feedback/components/status-form";
import { getFeedbackForStaff } from "@/modules/feedback/queries";
import { ADMIN_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Feedback" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/feedback")!;
const card = "rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8";

export default async function FeedbackDetailPage({ params }: PageProps<"/admin/feedback/[number]">) {
  const viewer = await requireUser();
  if (!can(viewer, "feedback.manage")) return <NoAccess item={nav} />;
  const { number: raw } = await params;
  const item = /^\d{1,10}$/.test(raw) ? await getFeedbackForStaff(viewer, Number(raw)) : null;
  if (!item) notFound();

  return (
    <>
      <PageHeader
        eyebrow={`Feedback #${item.number}`}
        title={item.title}
        emoji={nav.emoji}
        tone={nav.tone}
        size="compact"
        breadcrumb={[{ label: "Feedback", href: "/admin/feedback" }, { label: `#${item.number}` }]}
        actions={<DeleteFeedbackButton number={item.number} />}
      />
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <KindBadge kind={item.kind} />
        <FeedbackStatusBadge status={item.status} />
        {item.needsReply && <NoticePill tone="sun">Needs reply</NoticePill>}
        {item.flags.length > 0 && (
          <NoticePill tone="coral">
            <TriangleAlert aria-hidden className="size-3.5" />
            {item.flags.map((flag) => TEXT_FLAG_LABELS[flag as TextFlag] ?? flag).join(", ")}
          </NoticePill>
        )}
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          <Conversation item={item} author={item.author} mode="staff" />
          <Section title="Reply" level={2} className="mt-10">
            <ReplyForm number={item.number} team />
          </Section>
        </div>

        <aside className="grid h-fit gap-4">
          <section aria-labelledby="status-title" className={card}>
            <h2 id="status-title" className="mb-3 font-display text-lg font-semibold">Status</h2>
            <StatusForm key={item.status} number={item.number} status={item.status} />
          </section>

          <section aria-labelledby="from-title" className={card}>
            <h2 id="from-title" className="mb-3 font-display text-lg font-semibold">From</h2>
            <UserChip user={item.author} showRole />
            <Button asChild variant="ghost" size="sm" className="mt-3 -ml-2">
              <Link href={`/admin/users?q=${encodeURIComponent(item.author.username)}`}>
                <Users aria-hidden data-icon="inline-start" />
                Open in Members
              </Link>
            </Button>
          </section>

          <section aria-labelledby="context-title" className={card}>
            <h2 id="context-title" className="mb-3 font-display text-lg font-semibold">Page and device</h2>
            <ContextList pagePath={item.pagePath} context={item.context} createdAt={item.createdAt} showVersion />
          </section>

          <section aria-labelledby="updates-title" className={card}>
            <h2 id="updates-title" className="font-display text-lg font-semibold">Updates</h2>
            {item.updates.length ? (
              <ul className="mt-2 grid gap-1.5 text-sm">
                {item.updates.map((update) => (
                  <li key={update.id} className="flex items-center justify-between gap-2">
                    <Link href={`/admin/feedback/updates/${update.id}`} className="min-w-0 truncate font-medium text-primary underline-offset-4 hover:underline">
                      {update.title}
                    </Link>
                    <span className="shrink-0 text-xs text-muted-foreground">{update.status === "published" ? "Published" : "Draft"}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">When this ships, post it on What&apos;s new and the member gets a thank-you.</p>
            )}
            <Button asChild variant="outline" size="sm" className="mt-3">
              <Link href={`/admin/feedback/updates/new?items=${item.number}`}>
                <Megaphone aria-hidden data-icon="inline-start" />
                Write an update
              </Link>
            </Button>
          </section>

          <p className="flex gap-2 rounded-xl bg-grape-soft/60 p-4 text-xs leading-relaxed text-grape-ink">
            <Bot aria-hidden className="mt-0.5 size-4 shrink-0" />
            The AI dev assistant sees this conversation (including internal notes) with the member shown only as a pseudonym. Hide any reply that
            misses the mark — the member won&apos;t see it.
          </p>
        </aside>
      </div>
    </>
  );
}
