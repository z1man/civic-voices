import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ChevronRight, ScrollText, X } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { AuditFilterBar } from "@/modules/admin/components/audit/audit-filters";
import { AuditList } from "@/modules/admin/components/audit/audit-list";
import { NoAccess } from "@/modules/admin/components/no-access";
import { listAuditEntries, listStaff, lookupUsers } from "@/modules/admin/queries";
import { AUDIT_PAGE_SIZE, auditFilterQuery, humanizeType, parseAuditFilters, toQueryString } from "@/modules/admin/service";
import { ADMIN_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Audit log" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/audit")!;

export default async function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  const viewer = await requireUser();
  if (!can(viewer, "audit.view")) return <NoAccess item={nav} />;

  const filters = parseAuditFilters(await searchParams);
  const targetUserId = filters.targetType === "user" ? filters.targetId : undefined;
  const [{ rows, hasMore }, staff, targetUsers] = await Promise.all([
    listAuditEntries(viewer, filters, { limit: AUDIT_PAGE_SIZE }),
    listStaff(viewer),
    lookupUsers(viewer, targetUserId ? [targetUserId] : []),
  ]);
  const now = new Date();
  const query = auditFilterQuery(filters);
  const filtered = Boolean(filters.action || filters.actorId || filters.targetType);
  const target = targetUserId ? targetUsers[targetUserId] : undefined;
  const targetLabel = !filters.targetType
    ? null
    : target
      ? `${target.displayName} (@${target.username})`
      : filters.targetId
        ? filters.targetType === "user"
          ? "a former member"
          : `one ${humanizeType(filters.targetType)}`
        : `every ${humanizeType(filters.targetType)}`;
  const olderHref = hasMore && rows.length ? `/admin/audit${toQueryString({ ...query, before: rows[rows.length - 1].createdAt.toISOString() })}` : null;

  return (
    <>
      <PageHeader
        title="Audit log"
        description="Who changed what, and when — role changes, consent, password resets, invites, moderation, and settings. Invite codes are partly hidden."
        emoji={nav.emoji}
        tone={nav.tone}
      />

      <div className="mb-6 grid gap-3">
        <AuditFilterBar filters={{ action: filters.action, actorId: filters.actorId, targetType: filters.targetType, targetId: filters.targetId }} staff={staff} />
        {targetLabel && (
          <p className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">Showing activity about</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-grape-soft py-0.5 pr-1 pl-2.5 font-medium text-grape-ink">
              {targetLabel}
              <Link
                href={`/admin/audit${toQueryString({ action: filters.action, actor: filters.actorId })}`}
                aria-label="Show activity about everyone"
                className="grid size-6 place-items-center rounded-full hover:bg-grape/15 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <X aria-hidden className="size-3.5" />
              </Link>
            </span>
          </p>
        )}
      </div>

      <section aria-labelledby="audit-results">
        <h2 id="audit-results" className="sr-only">
          Activity
        </h2>
        <p aria-live="polite" className="sr-only">
          {rows.length === 0 ? "No matching activity." : `Showing ${rows.length} entries.`}
        </p>

        {filters.before && (
          <Button asChild variant="ghost" size="sm" className="mb-4 text-muted-foreground">
            <Link href={`/admin/audit${toQueryString(query)}`}>
              <ArrowLeft aria-hidden data-icon="inline-start" />
              Back to the newest
            </Link>
          </Button>
        )}

        {rows.length > 0 ? (
          <AuditList rows={rows} now={now} />
        ) : (
          <EmptyState
            icon={ScrollText}
            tone="ink"
            title={filtered ? "Nothing matches these filters" : filters.before ? "That's the beginning" : "No activity yet"}
            description={
              filtered
                ? "Try another kind of activity or another person."
                : filters.before
                  ? "There are no older entries."
                  : "Changes to members, invites, moderation, and settings will be listed here."
            }
            action={
              filtered ? (
                <Button asChild variant="outline">
                  <Link href="/admin/audit">Show all activity</Link>
                </Button>
              ) : undefined
            }
          />
        )}

        {olderHref && (
          <div className="mt-6 flex justify-center">
            <Button asChild variant="outline">
              <Link href={olderHref}>
                Older entries
                <ChevronRight aria-hidden data-icon="inline-end" />
              </Link>
            </Button>
          </div>
        )}
      </section>
    </>
  );
}
