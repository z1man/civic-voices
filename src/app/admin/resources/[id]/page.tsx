import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { RelativeTime } from "@/components/shared/relative-time";
import { StatusBadge } from "@/components/shared/status-badge";
import { UserChip } from "@/components/shared/user-chip";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { plural } from "@/lib/text";
import { formatClub } from "@/lib/time";
import { NoAccess } from "@/modules/admin/components/no-access";
import { ADMIN_NAV } from "@/modules/registry";
import { publishesDirectly } from "@/modules/resources/access";
import { AddToCollection } from "@/modules/resources/components/collection-controls";
import { ExternalLink } from "@/modules/resources/components/external-link";
import { ResourceForm } from "@/modules/resources/components/resource-form";
import { ArchiveButton, CheckedButton, FeatureButton, RestoreButton } from "@/modules/resources/components/staff-buttons";
import { StatusBanner } from "@/modules/resources/components/status-banner";
import { SOURCE_LABELS, STATUS_LABELS, TOPIC_META } from "@/modules/resources/constants";
import { getForStaff, listCollectionsForStaff } from "@/modules/resources/queries";
import { monthYear } from "@/modules/resources/service";

export const metadata: Metadata = { title: "Edit resource" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/resources")!;

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-0.5">
      <dt className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

export default async function Page({ params }: PageProps<"/admin/resources/[id]">) {
  const viewer = await requireUser();
  if (!can(viewer, "resources.manage")) return <NoAccess item={nav} />;
  const { id } = await params;
  const [item, collections] = await Promise.all([getForStaff(viewer, id), listCollectionsForStaff(viewer)]);
  if (!item) notFound();
  const topic = TOPIC_META[item.topic];
  const inLibrary = item.status === "published";
  const direct = publishesDirectly(viewer);
  const otherCollections = collections
    .filter((collection) => !item.collections.some((current) => current.id === collection.id))
    .map((collection) => ({ id: collection.id, title: collection.title }));

  return (
    <>
      <PageHeader
        size="compact"
        title={item.title}
        emoji={topic.emoji}
        tone={topic.tone}
        breadcrumb={[{ label: "Resources", href: "/admin/resources" }, { label: item.title }]}
        actions={
          <>
            <Button asChild variant="outline">
              <Link href={`/resources/${item.id}`}>
                <ArrowUpRight aria-hidden data-icon="inline-start" />
                View
              </Link>
            </Button>
            {inLibrary && item.canDecide && <FeatureButton id={item.id} title={item.title} featured={item.featured} />}
            {inLibrary && item.canDecide && <ArchiveButton id={item.id} title={item.title} version={item.version} />}
            {item.status === "hidden" && item.canDecide && <RestoreButton id={item.id} title={item.title} version={item.version} />}
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted-foreground">
          <StatusBadge status={item.status} label={STATUS_LABELS[item.status]} />
          <span>{SOURCE_LABELS[item.source]}</span>
          <span>{plural(item.saveCount, "save")}, {item.helpfulCount} helpful</span>
        </div>
      </PageHeader>

      {(item.status === "pending" || item.status === "rejected") && (
        <StatusBanner item={{ ...item, staff: { canDecide: item.canDecide, version: item.version } }} />
      )}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start">
        <div className="min-w-0 rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-7">
          <ResourceForm
            mode="staff"
            id={item.id}
            version={item.version}
            needsApproval={!direct}
            cancelHref="/admin/resources"
            initial={{
              format: item.url ? "link" : "page",
              kind: item.kind,
              topic: item.topic,
              title: item.title,
              description: item.description,
              audience: item.audience,
              url: item.url ?? "",
              body: item.body,
            }}
          />
        </div>

        <aside aria-label="History and collections" className="grid gap-4 lg:sticky lg:top-20">
          {!direct && inLibrary && (
            <p className="rounded-xl bg-muted/60 p-4 text-sm leading-relaxed ring-1 ring-foreground/8">
              {item.canDecide
                ? "You can fix words right away. If you change where it links, it waits for another leader or the advisor."
                : "You added this one, so any change waits for another leader or the advisor."}
            </p>
          )}
          <section aria-labelledby="resource-history" className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
            <h2 id="resource-history" className="text-base font-semibold tracking-tight">History</h2>
            <dl className="mt-3 grid gap-3.5 text-sm">
              {item.author ? (
                <Fact label="Shared by"><UserChip user={item.author} size="sm" /></Fact>
              ) : (
                <Fact label="Added by">{item.addedBy ?? "The starter library"}</Fact>
              )}
              <Fact label="Added">{formatClub(item.createdAt, "MMM d, yyyy")}</Fact>
              {item.reviewedAt && (
                <Fact label={inLibrary ? "Approved" : "Decided"}>
                  <RelativeTime date={item.reviewedAt} />
                  {item.reviewedBy && ` by ${item.reviewedBy}`}
                </Fact>
              )}
              {item.editedAt && (
                <Fact label="Last edit">
                  <RelativeTime date={item.editedAt} />
                  {item.editedByName && ` by ${item.editedByName}`}
                </Fact>
              )}
              {item.url && <Fact label="Link checked">{item.verifiedAt ? monthYear(item.verifiedAt) : inLibrary ? "Not since it was approved" : "Not yet"}</Fact>}
            </dl>
            {item.url && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Button asChild variant="outline" size="sm">
                  <ExternalLink href={item.url}>Open link</ExternalLink>
                </Button>
                {inLibrary && <CheckedButton id={item.id} title={item.title} size="sm" />}
              </div>
            )}
            {item.source === "content" && (
              <p className="mt-4 border-t border-border/70 pt-4 text-xs leading-relaxed text-muted-foreground">
                {item.editedAt
                  ? "Part of the starter library. You changed it here, so site updates leave your version alone."
                  : "Part of the starter library. Site updates can improve it, unless you change it here."}
              </p>
            )}
          </section>
          {inLibrary && (
            <section aria-labelledby="resource-in-collections" className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
              <h2 id="resource-in-collections" className="text-base font-semibold tracking-tight">Collections</h2>
              {item.collections.length > 0 ? (
                <ul className="mt-2 grid gap-1.5 text-sm">
                  {item.collections.map((collection) => (
                    <li key={collection.id}>
                      <Link
                        href={`/admin/resources/collections/${collection.id}`}
                        className="rounded-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        {collection.title}
                      </Link>
                      {!collection.published && <span className="text-muted-foreground"> (draft)</span>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">Not in a collection yet.</p>
              )}
              <div className="mt-4 empty:hidden">
                <AddToCollection itemId={item.id} options={otherCollections} />
              </div>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
