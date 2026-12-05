import type { Metadata } from "next";
import { Inbox, ShieldCheck } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { countOpenReports, listReports } from "@/lib/moderation/queue";
import { FilterChips } from "@/modules/admin/components/filter-chips";
import { NoAccess } from "@/modules/admin/components/no-access";
import { ReportCard } from "@/modules/admin/components/reports/report-card";
import { lookupUsers } from "@/modules/admin/queries";
import { parseReportFilter, plural, type ReportFilter } from "@/modules/admin/service";
import { ADMIN_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Reports" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/reports")!;

const VIEWS: { view: ReportFilter; label: string }[] = [
  { view: "open", label: "Open" },
  { view: "resolved", label: "Resolved" },
  { view: "dismissed", label: "Dismissed" },
  { view: "all", label: "All" },
];

const EMPTY: Record<ReportFilter, { title: string; description: string }> = {
  open: {
    title: "No open reports",
    description: "When a member reports a post or another member, it lands here privately. Only moderators can see reports.",
  },
  resolved: { title: "No resolved reports yet", description: "Reports you close by hiding content or marking them resolved will be listed here." },
  dismissed: { title: "No dismissed reports", description: "Reports you decide aren't a problem will be listed here." },
  all: { title: "No reports yet", description: "When a member reports something, it lands here privately." },
};

export default async function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  const viewer = await requireUser();
  if (!can(viewer, "content.moderate")) return <NoAccess item={nav} />;

  const view = parseReportFilter(await searchParams);
  const [reports, openCount] = await Promise.all([listReports(viewer, { status: view, limit: 100 }), countOpenReports(viewer)]);
  const members = await lookupUsers(
    viewer,
    reports.filter((report) => report.targetType === "user").map((report) => report.targetId),
  );
  const canManageUsers = can(viewer, "users.manage");

  return (
    <>
      <PageHeader
        title="Reports"
        description="Confidential reports from members. Look at what was reported, then hide it, keep it up, or follow up with the member. Reporters are never told who handled it."
        emoji={nav.emoji}
        tone={nav.tone}
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <FilterChips
          label="Report status"
          chips={VIEWS.map(({ view: option, label }) => ({
            label,
            href: option === "open" ? "/admin/reports" : `/admin/reports?status=${option}`,
            active: view === option,
            count: option === "open" ? openCount : undefined,
            attention: option === "open",
          }))}
        />
        <p aria-live="polite" className="text-sm text-muted-foreground">
          {view === "open" ? (openCount === 0 ? "Nothing to review" : `${plural(openCount, "report")} to review`) : `${plural(reports.length, "report")}`}
        </p>
      </div>

      {reports.length > 0 ? (
        <div className="grid gap-4">
          {reports.map((report) => (
            <ReportCard
              key={report.id}
              report={report}
              reportedMember={report.targetType === "user" ? (members[report.targetId] ?? null) : null}
              canManageUsers={canManageUsers}
            />
          ))}
        </div>
      ) : (
        <EmptyState icon={view === "open" ? ShieldCheck : Inbox} tone={view === "open" ? "leaf" : "ink"} {...EMPTY[view]} />
      )}
    </>
  );
}
