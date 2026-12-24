"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useSelectedLayoutSegments } from "next/navigation";
import { ChevronRight, Settings2 } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { PageHeader } from "@/components/shared/page-header";
import { TabNav } from "@/components/shared/tab-nav";
import { Button } from "@/components/ui/button";
import type { ClassInfo, SessionSummary } from "../queries";
import { classHref, manageHref } from "../service";
import { DOT } from "./bits";
import { PhasePill } from "./pills";
import { RoomButton } from "./session-hero";

const TABS = [
  { label: "Overview", path: "" },
  { label: "Sessions", path: "/sessions" },
  { label: "Assignments", path: "/assignments" },
  { label: "Materials", path: "/materials" },
  { label: "People", path: "/people" },
  { label: "Grades", path: "/grades" },
] as const;

export type ClassHeaderProps = {
  klass: Pick<ClassInfo, "id" | "title" | "emoji" | "tone" | "scheduleNote">;
  /** Display names, "Tara T. and Leo K." */
  teachers: string;
  /** Teachers preview the student pages: they get "Manage" and no Grades tab. */
  staff: boolean;
  todos: number;
  missing: boolean;
  /** The session whose room is open right now. */
  live: SessionSummary | null;
};

/**
 * The top of every class page. The class is the page title on its tabs; on a single session, assignment or handout
 * it shrinks to a breadcrumb, because that page has its own title.
 */
export function ClassHeader({ klass, teachers, staff, todos, missing, live }: ClassHeaderProps) {
  const segments = useSelectedLayoutSegments();
  const [section, item] = segments;
  const home = classHref(klass.id);
  const tabs = TABS.filter((tab) => !staff || tab.path !== "/grades");
  const manage = staff && (
    <Button asChild variant="outline" size={item ? "sm" : "default"}>
      <Link href={manageHref(klass.id)}>
        <Settings2 aria-hidden data-icon="inline-start" />
        Manage
      </Link>
    </Button>
  );
  const tabList = useRef<HTMLDivElement>(null);

  // The tabs scroll sideways on a phone, so bring the current one into view. Only sideways: the page keeps its place.
  useEffect(() => {
    const list = tabList.current?.querySelector("ul");
    const tab = list?.querySelector<HTMLElement>("[aria-current=page]");
    if (list && tab) list.scrollLeft = tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2;
  }, [section]);

  // The overview and the session's own page already show it in full.
  const showLive = live && section && !(section === "sessions" && item === live.id);

  return (
    <>
      {item ? (
        <div className="mb-3 flex items-center justify-between gap-3">
          <nav aria-label="Breadcrumb" className="min-w-0">
            <ol className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
              <li className="shrink-0">
                <Link href="/classes" className="rounded-sm outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
                  Classes
                </Link>
              </li>
              <li aria-hidden className="shrink-0">
                <ChevronRight className="size-3.5" />
              </li>
              <li className="min-w-0">
                <Link
                  href={home}
                  className="flex min-w-0 items-center gap-1.5 rounded-sm font-medium text-foreground outline-none hover:underline hover:underline-offset-4 focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <Emoji name={klass.emoji} size={18} decorative />
                  <span className="truncate">{klass.title}</span>
                </Link>
              </li>
            </ol>
          </nav>
          {manage}
        </div>
      ) : (
        <PageHeader
          size="compact"
          rule={false}
          className="mb-4 sm:mb-5"
          breadcrumb={[{ label: "Classes", href: "/classes" }, { label: klass.title }]}
          title={klass.title}
          description={[klass.scheduleNote, teachers && `Taught by ${teachers}`].filter(Boolean).join(DOT) || undefined}
          emoji={klass.emoji}
          tone={klass.tone}
          actions={manage}
        />
      )}
      <div ref={tabList}>
        <TabNav
          label={klass.title}
          className="mb-6 sm:mb-8"
          items={tabs.map(({ label, path }) => ({
            label,
            href: `${home}${path}`,
            ...(path === "/assignments" && { count: todos, attention: missing }),
          }))}
        />
      </div>
      {showLive && (
        <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl bg-leaf-soft px-4 py-3 ring-1 ring-leaf/40 sm:mb-8 sm:px-5">
          <PhasePill session={live} />
          <Link
            href={`${home}/sessions/${live.id}`}
            className="min-w-0 flex-1 basis-40 rounded-sm font-semibold underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {live.title}
          </Link>
          {live.roomUrl && <RoomButton url={live.roomUrl} className="h-10 w-full px-4 text-sm sm:w-auto" />}
        </div>
      )}
    </>
  );
}
