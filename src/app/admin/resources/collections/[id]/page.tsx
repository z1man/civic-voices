import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, Search } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { normalizeSearch, plural } from "@/lib/text";
import { NoAccess } from "@/modules/admin/components/no-access";
import { ADMIN_NAV } from "@/modules/registry";
import {
  AddItemButton, DeleteCollectionButton, MoveItemButtons, PublishCollectionButton, RemoveItemButton,
} from "@/modules/resources/components/collection-controls";
import { CollectionForm } from "@/modules/resources/components/collection-form";
import { CollectionStatus } from "@/modules/resources/components/collection-status";
import { KindTile } from "@/modules/resources/components/kind-icon";
import { KIND_META, RESOURCE_LIMITS, STATUS_LABELS } from "@/modules/resources/constants";
import { getCollectionForStaff, listCollectionCandidates, type CollectionEntry } from "@/modules/resources/queries";
import { sourceLabel } from "@/modules/resources/service";

export const metadata: Metadata = { title: "Edit collection" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/resources")!;

function Entry({ item, children }: { item: Omit<CollectionEntry, "status"> & Partial<Pick<CollectionEntry, "status">>; children: React.ReactNode }) {
  return (
    <>
      <KindTile kind={item.kind} topic={item.topic} />
      <div className="min-w-0 flex-1">
        <Link
          href={`/resources/${item.id}`}
          className="rounded-sm text-sm leading-snug font-semibold underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {item.title}
        </Link>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          {KIND_META[item.kind].label} · {sourceLabel(item)}
          {item.status && item.status !== "published" && <StatusBadge status={item.status} label={STATUS_LABELS[item.status]} />}
        </p>
      </div>
      {children}
    </>
  );
}

export default async function Page({ params, searchParams }: PageProps<"/admin/resources/collections/[id]">) {
  const viewer = await requireUser();
  if (!can(viewer, "resources.manage")) return <NoAccess item={nav} />;
  const { id } = await params;
  const collection = await getCollectionForStaff(viewer, id);
  if (!collection) notFound();
  const q = normalizeSearch((await searchParams).q);
  const candidates = await listCollectionCandidates(viewer, collection.id, q, 10);
  const full = collection.items.length >= RESOURCE_LIMITS.collectionItems;

  return (
    <>
      <PageHeader
        size="compact"
        title={collection.title}
        emoji={collection.emoji}
        tone={collection.tone}
        breadcrumb={[{ label: "Resources", href: "/admin/resources" }, { label: "Collections", href: "/admin/resources/collections" }, { label: collection.title }]}
        actions={
          <>
            <Button asChild variant="outline">
              <Link href={`/resources/collections/${collection.slug}`}>
                <ArrowUpRight aria-hidden data-icon="inline-start" />
                {collection.published ? "View" : "Preview"}
              </Link>
            </Button>
            <PublishCollectionButton id={collection.id} published={collection.published} />
            {collection.source === "staff" && <DeleteCollectionButton id={collection.id} title={collection.title} />}
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted-foreground">
          <CollectionStatus published={collection.published} />
          {plural(collection.itemCount, "resource")}
          {collection.source === "content" && <span>Comes with the site. What you change here is kept.</span>}
        </div>
      </PageHeader>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-8">
        <Section id="collection-list" title="Reading order" description="Members go through it from top to bottom." className="min-w-0">
          {collection.items.length > 0 ? (
            <ol className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
              {collection.items.map((item, index) => (
                <li key={item.id} className="flex items-center gap-3 px-3 py-3 sm:px-4">
                  <span aria-hidden className="w-5 shrink-0 text-center text-sm font-semibold text-muted-foreground tabular-nums">{index + 1}</span>
                  <Entry item={item}>
                    <span className="flex shrink-0 items-center max-sm:flex-col">
                      <MoveItemButtons collectionId={collection.id} itemId={item.id} title={item.title} position={index + 1} total={collection.items.length} />
                      <RemoveItemButton collectionId={collection.id} itemId={item.id} title={item.title} />
                    </span>
                  </Entry>
                </li>
              ))}
            </ol>
          ) : (
            <p className="rounded-xl border border-dashed border-border bg-card/40 px-5 py-8 text-center text-sm text-muted-foreground">
              Nothing here yet. Add the first resource from the list.
            </p>
          )}
        </Section>

        <Section id="add-resources" title="Add resources" description="Newest first, or search for a title or site." className="min-w-0">
          <form action={`/admin/resources/collections/${collection.id}`} role="search" className="mb-3 flex gap-2">
            <div className="relative min-w-0 flex-1">
              <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                key={q}
                type="search"
                name="q"
                defaultValue={q}
                maxLength={80}
                aria-label="Search the library"
                placeholder="Search the library"
                autoComplete="off"
                className="h-10 bg-card pl-9"
              />
            </div>
            <Button type="submit" variant="outline" className="h-10">Search</Button>
          </form>
          {full ? (
            <p className="text-sm text-muted-foreground">A collection holds up to {RESOURCE_LIMITS.collectionItems} resources. Remove one to add another.</p>
          ) : candidates.length > 0 ? (
            <ul className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
              {candidates.map((item) => (
                <li key={item.id} className="flex items-center gap-3 px-3 py-2.5">
                  <Entry item={item}>
                    <AddItemButton collectionId={collection.id} itemId={item.id} title={item.title} />
                  </Entry>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{q ? "Nothing else in the library matches." : "Everything in the library is already here."}</p>
          )}
        </Section>
      </div>

      <Section id="collection-details" title="Details" className="mt-10 max-w-3xl">
        <div className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-7">
          <CollectionForm
            initial={{ id: collection.id, title: collection.title, description: collection.description, emoji: collection.emoji, tone: collection.tone }}
          />
        </div>
      </Section>
    </>
  );
}
