import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Plus, TriangleAlert } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Emoji } from "@/components/shared/emoji";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { formatDay } from "@/lib/dates";
import { safeAppPath, safeHttpsUrl, urlHost } from "@/lib/text";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { MATERIAL_META } from "@/modules/classes/constants";
import { MaterialRowActions } from "@/modules/classes/staff/components/material-forms";
import { managedClass } from "@/modules/classes/staff/page-data";
import { getMaterials, type MaterialItem } from "@/modules/classes/staff/queries";

export async function generateMetadata({ params }: PageProps<"/admin/classes/[classId]/materials">): Promise<Metadata> {
  const { klass } = await managedClass((await params).classId);
  return { title: `Materials · ${klass.title}` };
}

const TITLE_LINK = "rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50";

/** Opens what the student opens. */
function MaterialTitle({ item }: { item: MaterialItem }) {
  if (item.kind === "link") {
    const url = safeHttpsUrl(item.url ?? "");
    return url ? (
      <a href={url} target="_blank" rel="noopener noreferrer nofollow" className={TITLE_LINK}>
        {item.title}
        <ArrowUpRight aria-hidden className="ml-1 inline size-3.5 text-muted-foreground" />
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    ) : (
      item.title
    );
  }
  const href = item.kind === "page" ? `/classes/${item.classId}/materials/${item.id}` : item.available && safeAppPath(item.href ?? "");
  return href ? (
    <Link href={href} className={TITLE_LINK}>
      {item.title}
    </Link>
  ) : (
    item.title
  );
}

export default async function MaterialsPage({ params }: PageProps<"/admin/classes/[classId]/materials">) {
  const { classId } = await params;
  const { viewer, readOnly } = await managedClass(classId);
  const { klass, groups, total } = await getMaterials(viewer, classId);
  const add = !readOnly && (
    <Button asChild>
      <Link href={`/admin/classes/${klass.id}/materials/new`}>
        <Plus aria-hidden data-icon="inline-start" />
        Add material
      </Link>
    </Button>
  );
  return (
    <Section id="materials" title="Materials" description="Students see them in this order. Materials for a session also appear on that session." actions={total > 0 && add}>
      {total === 0 ? (
        <EmptyState
          emoji="open-book"
          tone="grape"
          level={3}
          title="No materials yet"
          description="Write a handout, link to a website, or add courses, lessons, quizzes, and library resources from this site."
          action={add || undefined}
        />
      ) : (
        <div className="space-y-8">
          {groups.map(({ session, items }) => (
            <section key={session?.id ?? "class"} aria-labelledby={`group-${session?.id ?? "class"}`}>
              <h3 id={`group-${session?.id ?? "class"}`} className="mb-2.5 text-sm font-semibold tracking-normal [font-family:inherit]">
                {session ? (
                  <>
                    <Link href={`/admin/classes/${klass.id}/sessions/${session.id}`} className={TITLE_LINK}>
                      {session.title}
                    </Link>
                    <span className="font-normal text-muted-foreground"> · {formatDay(session.startsAt)}</span>
                  </>
                ) : (
                  "For the whole class"
                )}
              </h3>
              <ul className="divide-y divide-border/70 overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
                {items.map((item, index) => {
                  const meta = MATERIAL_META[item.kind];
                  return (
                    <li key={item.id} className="flex flex-col gap-1 px-4 py-3 @xl:flex-row @xl:items-center @xl:gap-4 sm:px-5">
                      <div className="flex min-w-0 flex-1 items-start gap-3.5">
                        <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-lg", tone(meta.tone).softBg)}>
                          <Emoji name={meta.emoji} size={24} decorative />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[0.9375rem] leading-snug font-medium">
                            <MaterialTitle item={item} />
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
                            {meta.label}
                            {item.kind === "link" && item.url && ` at ${urlHost(item.url)}`}
                            {item.description && ` · ${item.description}`}
                          </p>
                          {!item.available && (
                            <p className="mt-1 flex items-start gap-1.5 text-sm font-medium text-coral-ink">
                              <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                              Students can&apos;t open this anymore: it was unpublished or removed.
                            </p>
                          )}
                        </div>
                      </div>
                      {!readOnly && (
                        <div className="@max-xl:-mb-1 @max-xl:pl-12">
                          <MaterialRowActions classId={klass.id} material={{ id: item.id, title: item.title, kind: item.kind }} first={index === 0} last={index === items.length - 1} />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Section>
  );
}
