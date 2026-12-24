import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Pencil, Plus } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Emoji } from "@/components/shared/emoji";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { plural } from "@/lib/text";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { NoAccess } from "@/modules/admin/components/no-access";
import { ADMIN_NAV } from "@/modules/registry";
import { MoveCollectionButtons, PublishCollectionButton } from "@/modules/resources/components/collection-controls";
import { CollectionStatus } from "@/modules/resources/components/collection-status";
import { StaffHeader } from "@/modules/resources/components/staff-header";
import { listCollectionsForStaff } from "@/modules/resources/queries";

export const metadata: Metadata = { title: "Collections" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/resources")!;

function NewButton() {
  return (
    <Button asChild size="lg">
      <Link href="/admin/resources/collections/new">
        <Plus aria-hidden data-icon="inline-start" />
        New collection
      </Link>
    </Button>
  );
}

export default async function Page() {
  const viewer = await requireUser();
  if (!can(viewer, "resources.manage")) return <NoAccess item={nav} />;
  const collections = await listCollectionsForStaff(viewer);
  return (
    <>
      <StaffHeader title="Collections" description="Reading lists on the library's first page, in the order you set here." actions={<NewButton />} />
      {collections.length > 0 ? (
        <ol className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
          {collections.map((collection, index) => (
            <li key={collection.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:gap-5 sm:px-5">
              <div className="flex min-w-0 flex-1 items-start gap-3.5">
                <span aria-hidden className={cn("grid size-11 shrink-0 place-items-center rounded-xl", tone(collection.tone).softBg)}>
                  <Emoji name={collection.emoji} size={28} decorative />
                </span>
                <div className="min-w-0">
                  <h2 className="font-sans text-[0.9375rem] leading-snug font-semibold tracking-normal">
                    <Link
                      href={`/admin/resources/collections/${collection.id}`}
                      className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      {collection.title}
                    </Link>
                  </h2>
                  <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{collection.description}</p>
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <CollectionStatus published={collection.published} />
                    <span>
                      {plural(collection.itemCount, "resource")}
                      {collection.totalItems > collection.itemCount && `, ${collection.totalItems - collection.itemCount} hidden from members`}
                    </span>
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-1.5 max-sm:pl-[3.625rem]">
                <MoveCollectionButtons id={collection.id} title={collection.title} position={index + 1} total={collections.length} />
                <Button asChild variant="outline" size="sm">
                  <Link href={`/admin/resources/collections/${collection.id}`}>
                    <Pencil aria-hidden data-icon="inline-start" />
                    Edit<span className="sr-only"> {collection.title}</span>
                  </Link>
                </Button>
                {collection.published ? (
                  <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
                    <Link href={`/resources/collections/${collection.slug}`}>
                      <ArrowUpRight aria-hidden data-icon="inline-start" />
                      View<span className="sr-only"> {collection.title} as members see it</span>
                    </Link>
                  </Button>
                ) : (
                  <PublishCollectionButton id={collection.id} title={collection.title} published={false} size="sm" />
                )}
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <EmptyState
          icon={nav.icon}
          tone="leaf"
          title="No collections yet"
          description="Group a few resources around one goal, such as getting ready for a first speech."
          action={<NewButton />}
        />
      )}
    </>
  );
}
