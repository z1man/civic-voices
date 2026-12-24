import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, LinkIcon } from "lucide-react";
import { Markdown } from "@/components/shared/markdown";
import { PageHeader } from "@/components/shared/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatDay } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { MATERIAL_META, type MaterialKind } from "@/modules/classes/constants";
import { Notice, OutsideLink, PANEL } from "@/modules/classes/student/components/bits";
import { SessionTag } from "@/modules/classes/student/components/lists";
import { classPageTitle, openClassPage } from "@/modules/classes/student/page-context";
import { getClassMaterial, listClassMaterials } from "@/modules/classes/student/queries";
import { classHref } from "@/modules/classes/student/service";

type Props = PageProps<"/classes/[classId]/materials/[materialId]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { materialId } = await params;
  const title = await classPageTitle(params, async (user, classId) => (await listClassMaterials(user, classId))?.find((item) => item.id === materialId)?.title);
  return { title };
}

const OPEN_LABELS: Record<Exclude<MaterialKind, "page" | "link">, string> = {
  course: "Open the course",
  lesson: "Open the lesson",
  quiz: "Open the quiz",
  resource: "Open the resource",
};

export default async function ClassMaterialPage({ params }: Props) {
  const { user, classId } = await openClassPage(params);
  const { materialId } = await params;
  const material = await getClassMaterial(user, classId, materialId);
  if (!material) notFound();
  const { kind, title, description, body, href, host, session, updatedAt } = material;
  const meta = MATERIAL_META[kind];
  // The handout comes right under the page title, so its first level is h2 whether the teacher wrote # or ##.
  const topLevel = /^#\s/m.test(body);

  return (
    <>
      <PageHeader size="compact" rule={false} className="mb-6 sm:mb-8" eyebrow={meta.label} title={title} description={description} emoji={meta.emoji} tone={meta.tone}>
        {session && <SessionTag classId={classId} session={session} />}
      </PageHeader>

      {kind === "page" ? (
        <article className={`${PANEL} max-w-3xl sm:p-8`}>
          {body.trim() ? <Markdown source={body} shiftHeadings={topLevel} /> : <p className="text-muted-foreground">This handout is empty for now.</p>}
          <p className="mt-8 border-t border-border/70 pt-4 text-xs text-muted-foreground">Last changed {formatDay(updatedAt, "full")}</p>
        </article>
      ) : !href ? (
        <Notice icon={LinkIcon} kind="warning" title="This link doesn't work">
          Let your teacher know, so they can fix it.
        </Notice>
      ) : (
        <div className={`${PANEL} flex max-w-3xl flex-wrap items-center justify-between gap-4`}>
          <p className="text-sm text-muted-foreground">
            {host ? (
              <>
                This opens <strong className="font-semibold text-foreground">{host}</strong> in a new tab. You&apos;ll be leaving Civic Voices.
              </>
            ) : (
              "This is part of Civic Voices, so your progress is saved as usual."
            )}
          </p>
          {host ? (
            <OutsideLink href={href} className={cn(buttonVariants({ size: "lg" }))}>
              Open {host}
            </OutsideLink>
          ) : (
            <Button asChild size="lg">
              <Link href={href}>
                {OPEN_LABELS[kind as keyof typeof OPEN_LABELS]}
                <ArrowRight aria-hidden data-icon="inline-end" />
              </Link>
            </Button>
          )}
        </div>
      )}

      <Button asChild variant="ghost" className="mt-6 text-muted-foreground">
        <Link href={`${classHref(classId)}/materials`}>
          <ArrowLeft aria-hidden data-icon="inline-start" />
          All materials
        </Link>
      </Button>
    </>
  );
}
