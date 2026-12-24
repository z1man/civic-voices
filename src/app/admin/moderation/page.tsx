import type { Metadata } from "next";
import Link from "next/link";
import { BellRing, ClipboardCheck, FilePenLine, ScrollText, ShieldCheck, Sparkles } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { countQueue, listQueue } from "@/lib/moderation/queue";
import { getSetting } from "@/lib/settings";
import { cn } from "@/lib/utils";
import { FilterChips } from "@/modules/admin/components/filter-chips";
import { ContentPreview } from "@/modules/admin/components/moderation/content-preview";
import { ModerationActions } from "@/modules/admin/components/moderation/moderation-actions";
import { NoAccess } from "@/modules/admin/components/no-access";
import { moderationSourceLabels } from "@/modules/admin/queries";
import { humanizeType, parseSourceType, plural } from "@/modules/admin/service";
import { ADMIN_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Moderation" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/moderation")!;

function HowItWorks({ premoderation, canChangeSettings }: { premoderation: boolean; canChangeSettings: boolean }) {
  const points = [
    {
      icon: ClipboardCheck,
      text: premoderation
        ? "Pre-moderation is on: new posts from members and alumni wait here until a moderator approves them."
        : "Pre-moderation is off: clean posts go live right away. Flagged posts and everything shared in the resource library wait here.",
    },
    { icon: ShieldCheck, text: "The word filter also holds anything that looks unkind or shares personal info — even from leaders." },
    { icon: FilePenLine, text: "You only approve what you read: if the author edits a post in the meantime, you're asked to read it again." },
    { icon: BellRing, text: "Approving tells the author. Not approving sends a gentle, private notice." },
    { icon: ScrollText, text: "Every decision is saved in the audit log." },
  ];
  return (
    <aside aria-labelledby="how-moderation-works" className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
      <h2 id="how-moderation-works" className="font-display text-lg font-semibold tracking-tight">
        How moderation works
      </h2>
      <ul className="mt-3 grid gap-3 text-sm text-muted-foreground">
        {points.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-start gap-2.5">
            <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-teal-ink" />
            <span>{text}</span>
          </li>
        ))}
      </ul>
      {canChangeSettings && (
        <Button asChild variant="outline" size="sm" className="mt-4">
          <Link href="/admin/settings#switches">Moderation settings</Link>
        </Button>
      )}
    </aside>
  );
}

export default async function ModerationPage({ searchParams }: PageProps<"/admin/moderation">) {
  const viewer = await requireUser();
  if (!can(viewer, "content.moderate")) return <NoAccess item={nav} />;

  const labels = moderationSourceLabels();
  const requested = parseSourceType(await searchParams);
  const type = requested && labels[requested] ? requested : undefined;
  const [counts, items, premoderation] = await Promise.all([
    countQueue(viewer),
    listQueue(viewer, { types: type ? [type] : undefined, limit: 50 }),
    getSetting("premoderation"),
  ]);
  const sourcesConnected = Object.keys(labels).length;
  const chips = counts.bySource.filter((source) => source.count > 0 || source.type === type);

  return (
    <>
      <PageHeader
        title="Moderation"
        description="Member posts waiting for a second look. Approve what's kind and on-topic; hide or don't approve anything that breaks the community guidelines."
        emoji={nav.emoji}
        tone={nav.tone}
        actions={
          <span
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-medium ring-1 ring-inset",
              premoderation ? "bg-teal-soft text-teal-ink ring-teal/25" : "bg-muted text-muted-foreground ring-foreground/10",
            )}
          >
            <ShieldCheck aria-hidden className="size-4" />
            Pre-moderation {premoderation ? "on" : "off"}
          </span>
        }
      />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
        <section aria-labelledby="queue-title" className="min-w-0">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 id="queue-title" className="font-display text-xl font-semibold tracking-tight sm:text-2xl">
              Waiting for review
            </h2>
            <p aria-live="polite" className="text-sm text-muted-foreground">
              {counts.total === 0 ? "Nothing waiting" : `${plural(counts.total, "item")} waiting`}
            </p>
          </div>

          {sourcesConnected > 0 && counts.total > 0 && (
            <FilterChips
              label="Content types"
              className="mb-4"
              chips={[
                { label: "Everything", href: "/admin/moderation", active: !type, count: counts.total },
                ...chips.map((source) => ({
                  label: source.label,
                  href: `/admin/moderation?type=${source.type}`,
                  active: type === source.type,
                  count: source.count,
                })),
              ]}
            />
          )}

          {items.length > 0 ? (
            <ol className="grid gap-3">
              {items.map((item) => (
                <li key={`${item.type}:${item.id}`} className="rounded-xl bg-card p-4 shadow-xs ring-1 ring-foreground/8 sm:p-5">
                  <ContentPreview item={item} sourceLabel={labels[item.type] ?? humanizeType(item.type)} />
                  <div className="mt-4 border-t border-border/70 pt-4">
                    <ModerationActions type={item.type} id={item.id} title={item.title || "Untitled"} version={item.version} />
                  </div>
                </li>
              ))}
            </ol>
          ) : sourcesConnected === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              tone="teal"
              title="The queue is ready"
              description="When the forum, Q&A, Writing Lab, yearbook, and blog open, member posts that need a second look will appear here."
            />
          ) : type ? (
            <EmptyState
              icon={Sparkles}
              tone="leaf"
              size="sm"
              title={`No ${labels[type]?.toLowerCase() ?? "items"} waiting`}
              description="Everything of this type has been reviewed."
              action={
                <Button asChild variant="outline">
                  <Link href="/admin/moderation">Show everything</Link>
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={Sparkles}
              tone="leaf"
              title="All caught up"
              description="Nothing is waiting for review. New posts that need a look will show up here."
              action={
                <Button asChild variant="outline">
                  <Link href="/admin/reports">Check reports</Link>
                </Button>
              }
            />
          )}
        </section>

        <HowItWorks premoderation={premoderation} canChangeSettings={can(viewer, "settings.manage")} />
      </div>
    </>
  );
}
