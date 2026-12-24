import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { EyeOff, Pencil } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { plural } from "@/lib/text";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { CollectionCard } from "@/modules/resources/components/collection-card";
import { KindIcon } from "@/modules/resources/components/kind-icon";
import { SaveButton } from "@/modules/resources/components/mark-buttons";
import { SourceLink } from "@/modules/resources/components/resource-card";
import { KIND_META } from "@/modules/resources/constants";
import { getCollection, listCollections } from "@/modules/resources/queries";

const load = cache(async (slug: string) => {
  const user = await requireUser();
  return { user, collection: await getCollection(user, slug) };
});

export async function generateMetadata({ params }: PageProps<"/resources/collections/[slug]">): Promise<Metadata> {
  const { collection } = await load((await params).slug);
  return { title: collection ? `${collection.title} · Resources` : "Resources" };
}

export default async function Page({ params }: PageProps<"/resources/collections/[slug]">) {
  const { user, collection } = await load((await params).slug);
  if (!collection) notFound();
  const t = tone(collection.tone);
  const others = (await listCollections()).filter((other) => other.id !== collection.id).slice(0, 4);

  return (
    <>
      <PageHeader
        title={collection.title}
        description={collection.description}
        emoji={collection.emoji}
        tone={collection.tone}
        breadcrumb={[{ label: "Resources", href: "/resources" }, { label: "Collections", href: "/resources#collections" }, { label: collection.title }]}
        actions={
          can(user, "resources.manage") && (
            <Button asChild variant="outline" size="lg">
              <Link href={`/admin/resources/collections/${collection.id}`}>
                <Pencil aria-hidden data-icon="inline-start" />
                Edit collection
              </Link>
            </Button>
          )
        }
      />
      {!collection.published && (
        <p role="note" className="mb-6 flex items-start gap-3 rounded-xl bg-muted p-4 text-sm ring-1 ring-foreground/10">
          <EyeOff aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          This collection is a draft. Only club leaders and the advisor can open it.
        </p>
      )}

      {collection.items.length > 0 ? (
        <>
          <p className="mb-4 text-sm text-muted-foreground">{plural(collection.items.length, "resource")}, in the order that helps most</p>
          <ol className="grid gap-3">
            {collection.items.map((item, index) => (
              <li key={item.id} className="group relative isolate flex gap-4 rounded-xl bg-card p-4 shadow-xs ring-1 ring-foreground/8 transition-shadow duration-200 hover:shadow-md motion-reduce:transition-none sm:gap-5 sm:p-5">
                <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-full font-display text-lg font-semibold tabular-nums", t.soft)}>
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="pt-0.5 text-lg leading-snug font-semibold tracking-tight">
                      <Link
                        href={`/resources/${item.id}`}
                        className="rounded-sm outline-none after:absolute after:inset-0 after:rounded-xl after:content-[''] group-hover:underline group-hover:decoration-foreground/30 group-hover:underline-offset-4 focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
                      >
                        {item.title}
                      </Link>
                    </h2>
                    <SaveButton itemId={item.id} title={item.title} saved={item.saved} iconOnly className="relative z-10 -mt-1 -mr-2" />
                  </div>
                  <p className="mt-1 max-w-prose text-sm leading-relaxed text-muted-foreground sm:text-[0.9375rem]">{item.description}</p>
                  <div className="mt-1.5 flex min-h-8 flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <KindIcon kind={item.kind} />
                      {KIND_META[item.kind].label}
                    </span>
                    <SourceLink item={item} />
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <EmptyState
          emoji={collection.emoji}
          tone={collection.tone}
          title="Nothing in this collection right now"
          description="Its resources were moved or archived. The rest of the library is still here."
          action={
            <Button asChild size="lg">
              <Link href="/resources">Browse the library</Link>
            </Button>
          }
        />
      )}

      {others.length > 0 && (
        <Section id="more-collections" title="More collections" className="mt-12">
          <ul className="grid gap-4 sm:grid-cols-2">
            {others.map((other) => (
              <li key={other.id} className="min-w-0">
                <CollectionCard collection={other} />
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}
