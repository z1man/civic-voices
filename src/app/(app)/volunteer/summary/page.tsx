import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Lightbulb } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { FilterChips } from "@/modules/admin/components/filter-chips";
import { PrintButton } from "@/modules/volunteer/components/print-button";
import { ServiceRecordSheet } from "@/modules/volunteer/components/service-record";
import { getServiceRecord } from "@/modules/volunteer/queries";
import { schoolYearLabel } from "@/modules/volunteer/service";

export const metadata: Metadata = { title: "Service record" };

// The members shell has no print styles, so this page hides its chrome (sidebar, topbar, banners) in print.
const PRINT_CSS = `
@media print {
  @page { size: letter portrait; margin: 0.55in; }
  html, body { background: white !important; }
  .skip-link, [data-slot=sidebar], [data-slot=sidebar-gap], [data-slot=sidebar-container],
  [data-slot=app-inset] > header, [data-slot=app-inset] > [role=region], [data-sonner-toaster] { display: none !important; }
  [data-slot=sidebar-wrapper], [data-slot=app-inset], #main-content {
    display: block !important; min-height: 0 !important; padding: 0 !important; margin: 0 !important;
    max-width: none !important; background: white !important;
  }
  .service-record thead { display: table-header-group; }
  .service-record tr { break-inside: avoid; }
}`;

export default async function ServiceRecordPage({ searchParams }: PageProps<"/volunteer/summary">) {
  const user = await requireUser();
  const query = await searchParams;
  const canLog = can(user, "rewards.earn");
  const record = await getServiceRecord(user, { year: typeof query.year === "string" ? query.year : null });
  const generatedAt = new Date();

  return (
    <>
      <style>{PRINT_CSS}</style>
      <div className="print:hidden">
        <PageHeader
          size="compact"
          title="Service record"
          description="A printable record of your approved volunteer hours for school, applications or your own files. Only approved hours appear."
          emoji="scroll"
          tone="leaf"
          breadcrumb={[{ label: "Volunteer", href: "/volunteer" }, { label: "Service record" }]}
          actions={record.count > 0 ? <PrintButton /> : undefined}
        >
          {record.years.length > 0 && (
            <FilterChips
              label="Which hours to include"
              chips={[
                { label: "All approved service", href: "/volunteer/summary", active: record.year === null },
                ...record.years.map((year) => ({
                  label: schoolYearLabel(year),
                  href: `/volunteer/summary?year=${year}`,
                  active: record.year === year,
                })),
              ]}
            />
          )}
        </PageHeader>
      </div>

      {record.count > 0 ? (
        <>
          <ServiceRecordSheet record={record} member={{ displayName: user.displayName, grade: user.grade }} generatedAt={generatedAt} />
          <p className="mx-auto mt-6 flex max-w-3xl items-start gap-2 text-sm text-muted-foreground print:hidden">
            <Lightbulb aria-hidden className="mt-0.5 size-4 shrink-0 text-sun-ink" />
            <span>
              Choose “Save as PDF” in the print window to keep a copy. Many schools ask for a supervisor signature — bring the printout to the club
              advisor to sign. Your record shows your display name and grade only.
            </span>
          </p>
        </>
      ) : (
        <EmptyState
          emoji="scroll"
          tone="leaf"
          title={canLog ? "Your service record starts with your first approved hours" : "Service records are for club members"}
          description={
            canLog
              ? "Log your volunteer hours. Once the club advisor approves them, they appear here, ready to print."
              : "Guest accounts can browse opportunities, but only club members log hours."
          }
          action={
            <Button asChild size="lg">
              <Link href={canLog ? "/volunteer/hours#log-hours" : "/volunteer"}>
                {!canLog && <ArrowLeft aria-hidden data-icon="inline-start" />}
                {canLog ? "Log hours" : "Browse opportunities"}
              </Link>
            </Button>
          }
          className="print:hidden"
        />
      )}
    </>
  );
}
