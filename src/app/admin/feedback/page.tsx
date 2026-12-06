import type { Metadata } from "next";
import Link from "next/link";
import { Inbox, Megaphone, MessageSquareReply, Sparkles } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { StatCard } from "@/components/shared/stat-card";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { FilterChips } from "@/modules/admin/components/filter-chips";
import { NoAccess } from "@/modules/admin/components/no-access";
import { InboxCard } from "@/modules/feedback/components/feedback-cards";
import { FEEDBACK_KIND_META, FEEDBACK_KINDS } from "@/modules/feedback/constants";
import { getInboxCounts, listFeedbackInbox, parseInboxView, parseKind, type InboxView } from "@/modules/feedback/queries";
import { ADMIN_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Feedback" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/feedback")!;

const VIEWS: { view: InboxView; label: string }[] = [
  { view: "open", label: "Open" },
  { view: "needs-reply", label: "Needs reply" },
  { view: "new", label: "New" },
  { view: "done", label: "Done" },
  { view: "closed", label: "Closed" },
  { view: "all", label: "All" },
];

const EMPTY: Record<InboxView, { title: string; description: string }> = {
  open: { title: "Nothing open right now", description: "New feedback from members lands here. They can send it from the Feedback button on any page." },
  "needs-reply": { title: "Everyone has an answer", description: "When a member sends feedback or a follow-up, it waits here until the team or the AI dev assistant replies." },
  new: { title: "No new feedback", description: "Brand-new messages that nobody has replied to yet show up here." },
  done: { title: "Nothing marked done yet", description: "Fixed bugs and shipped ideas collect here. Celebrate them on What's new." },
  closed: { title: "Nothing closed", description: "Feedback you decide not to act on for now is kept here." },
  all: { title: "No feedback yet", description: "When members start sending feedback, every conversation is listed here." },
};

function href(view: InboxView, kind: string | null) {
  const params = new URLSearchParams();
  if (view !== "open") params.set("view", view);
  if (kind) params.set("kind", kind);
  const query = params.toString();
  return query ? `/admin/feedback?${query}` : "/admin/feedback";
}

export default async function FeedbackInboxPage({ searchParams }: PageProps<"/admin/feedback">) {
  const viewer = await requireUser();
  if (!can(viewer, "feedback.manage")) return <NoAccess item={nav} />;
  const query = await searchParams;
  const view = parseInboxView(query.view);
  const kind = parseKind(query.kind);
  const requested = typeof query.page === "string" && /^\d{1,6}$/.test(query.page) ? Number(query.page) : 1;
  const [inbox, counts] = await Promise.all([listFeedbackInbox(viewer, { view, kind, page: requested }), getInboxCounts(viewer)]);

  return (
    <>
      <PageHeader
        title="Feedback"
        description="What members are telling us. Reply, plan the work, and share what changed. The AI dev assistant reads and answers here too — every reply it writes is labeled."
        emoji={nav.emoji}
        tone={nav.tone}
        actions={
          <Button asChild variant="outline">
            <Link href="/admin/feedback/updates">
              <Megaphone aria-hidden data-icon="inline-start" />
              Updates
            </Link>
          </Button>
        }
      />

      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <StatCard label="Needs reply" value={counts["needs-reply"]} icon={MessageSquareReply} tone="sun" href={href("needs-reply", null)}
          hint={counts["needs-reply"] === 0 ? "All caught up" : "Members waiting for an answer"} />
        <StatCard label="Open" value={counts.open} icon={Inbox} tone="berry" href={href("open", null)} hint={`${counts.new} new`} />
        <StatCard label="Done" value={counts.done} icon={Sparkles} tone="leaf" href={href("done", null)} hint="Fixed or shipped" />
      </div>

      <div className="mb-5 grid gap-2">
        <FilterChips
          label="Feedback status"
          chips={VIEWS.map(({ view: option, label }) => ({
            label,
            href: href(option, kind),
            active: view === option,
            count: counts[option],
            attention: option === "needs-reply",
          }))}
        />
        <FilterChips
          label="Feedback kind"
          chips={[
            { label: "All kinds", href: href(view, null), active: !kind },
            ...FEEDBACK_KINDS.map((option) => ({ label: FEEDBACK_KIND_META[option].short, href: href(view, option), active: kind === option })),
          ]}
        />
      </div>

      <p aria-live="polite" className="sr-only">{`${inbox.total} feedback ${inbox.total === 1 ? "item" : "items"}`}</p>
      {inbox.items.length ? (
        <div className="grid gap-4">
          {inbox.items.map((item) => <InboxCard key={item.id} item={item} />)}
          <PaginationLinks
            page={inbox.page}
            totalPages={inbox.totalPages}
            basePath="/admin/feedback"
            query={{ view: view === "open" ? undefined : view, kind: kind ?? undefined }}
            className="mt-2"
          />
        </div>
      ) : (
        <EmptyState emoji={view === "needs-reply" ? "sparkles" : "thought-balloon"} tone={view === "needs-reply" ? "leaf" : "berry"} {...EMPTY[view]} />
      )}
    </>
  );
}
