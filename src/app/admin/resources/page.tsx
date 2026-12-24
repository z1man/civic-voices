import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Plus, ShieldCheck } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips } from "@/components/shared/filter-chips";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { plural } from "@/lib/text";
import { NoAccess } from "@/modules/admin/components/no-access";
import { ADMIN_NAV } from "@/modules/registry";
import { StaffHeader } from "@/modules/resources/components/staff-header";
import { StaffFilters, StaffList } from "@/modules/resources/components/staff-list";
import { STAFF_VIEW_LABELS, STAFF_VIEWS, type StaffView } from "@/modules/resources/constants";
import { listForStaff } from "@/modules/resources/queries";
import { parseStaffParams, staffHref } from "@/modules/resources/service";

export const metadata: Metadata = { title: "Resources" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/resources")!;

const EMPTY: Record<StaffView, { title: string; description: string }> = {
  published: { title: "The library is empty", description: "Add a club pick, or approve what members share." },
  picks: { title: "No staff picks", description: "Mark a resource as a staff pick to put it on the library's first page." },
  pending: { title: "Nothing is waiting", description: "New submissions from members show up here and in Moderation." },
  check: { title: "Every link is up to date", description: "Links show up here six months after someone last checked them." },
  hidden: { title: "Nothing is archived", description: "Archived resources are hidden from members. You can restore them here." },
  rejected: { title: "Nothing was turned down", description: "Submissions that weren't approved show up here." },
  all: { title: "The library is empty", description: "Add a club pick, or approve what members share." },
};

export default async function Page({ searchParams }: PageProps<"/admin/resources">) {
  const viewer = await requireUser();
  if (!can(viewer, "resources.manage")) return <NoAccess item={nav} />;
  const params = parseStaffParams(await searchParams);
  const { items, total, page, totalPages, counts } = await listForStaff(viewer, params);
  const filtered = params.q !== "" || params.topic !== null || params.source !== null;

  return (
    <>
      <StaffHeader
        title="Resources"
        description="Curate the library: add club picks, choose staff picks, and keep links working."
        actions={
          <Button asChild size="lg">
            <Link href="/admin/resources/new">
              <Plus aria-hidden data-icon="inline-start" />
              Add a club pick
            </Link>
          </Button>
        }
      />
      <div className="mb-5 grid gap-3">
        <FilterChips
          label="Show"
          chips={STAFF_VIEWS.map((view) => ({
            label: STAFF_VIEW_LABELS[view],
            href: staffHref({ ...params, view, page: 1 }),
            active: view === params.view,
            count: counts[view],
            attention: view === "pending" || view === "check",
          }))}
        />
        <StaffFilters params={params} />
      </div>
      {params.view === "pending" && total > 0 && (
        <p className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-sun-soft px-4 py-3 text-sm text-sun-ink ring-1 ring-sun/40">
          <ShieldCheck aria-hidden className="size-4 shrink-0" />
          <span className="min-w-0 flex-1 basis-64">Open each one before you approve it. Student leaders can&apos;t approve what they added themselves.</span>
          <Link
            href="/admin/moderation?type=resource"
            className="inline-flex items-center gap-1 rounded-sm font-semibold underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            Open in Moderation
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        </p>
      )}
      <p role="status" className="mb-3 text-sm text-muted-foreground">
        {plural(total, "resource")}
        {filtered && " with these filters"}
        {totalPages > 1 && `, page ${page} of ${totalPages}`}
      </p>
      {items.length > 0 ? (
        <>
          <StaffList items={items} />
          <PaginationLinks page={page} totalPages={totalPages} href={(next) => staffHref({ ...params, page: next })} label="Resource pages" className="mt-6" />
        </>
      ) : (
        <EmptyState
          icon={nav.icon}
          tone="leaf"
          title={filtered ? "Nothing matches these filters" : EMPTY[params.view].title}
          description={filtered ? "Try another word, topic, or source." : EMPTY[params.view].description}
          action={
            filtered && (
              <Button asChild variant="outline">
                <Link href={staffHref({ view: params.view })}>Clear filters</Link>
              </Button>
            )
          }
        />
      )}
    </>
  );
}
