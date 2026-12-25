import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, LifeBuoy, MessageCircleQuestion, MessageSquareHeart, ShieldCheck, type LucideIcon } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { PageHeader } from "@/components/shared/page-header";
import { CLUB } from "@/config/club";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import type { Role } from "@/lib/auth/types";
import { chaptersFor, findChapter, guideHref } from "@/modules/guide/service";
import { HelpBrowser } from "@/modules/hub/components/help-browser";
import { helpFor, parseTopic } from "@/modules/hub/help";

export const metadata: Metadata = { title: "Help" };

/** The way to the manual: this page has the short answers. */
function GuideCard({ role }: { role: Role }) {
  const [own, ...more] = chaptersFor(role).map((id) => findChapter(id)!);
  return (
    <section aria-labelledby="guide-title" className="mb-10 flex flex-col gap-5 rounded-2xl bg-teal-soft p-5 ring-1 ring-teal/15 sm:flex-row sm:items-center sm:p-6">
      <Emoji name="open-book" size={52} decorative className="shrink-0 -rotate-3" />
      <div className="min-w-0 flex-1">
        <h2 id="guide-title" className="font-display text-xl font-semibold tracking-tight">
          Step by step, with pictures
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          The user guide shows how everything works.
          {more.length > 0 && (
            <>
              {" "}
              Also for you: the {more.length === 1 ? "guide" : "guides"} for{" "}
              {more.map((chapter, index) => (
                <span key={chapter.id}>
                  {index > 0 && " and "}
                  <Link href={guideHref(chapter.id)} className="font-medium text-primary underline underline-offset-4">
                    {chapter.title.toLowerCase()}
                  </Link>
                </span>
              ))}
              .
            </>
          )}
        </p>
      </div>
      <Link href={guideHref(own.id)} className="inline-flex shrink-0 items-center gap-1.5 font-semibold text-primary underline-offset-4 hover:underline">
        Open your guide
        <ArrowRight aria-hidden className="size-4" />
      </Link>
    </section>
  );
}

function StillStuck({ canAsk, canSendFeedback }: { canAsk: boolean; canSendFeedback: boolean }) {
  const ways: { href: string; label: string; text: string; icon: LucideIcon }[] = [
    ...(canAsk ? [{ href: "/qa/ask", label: "Ask in Q&A", text: "Classmates and leaders answer.", icon: MessageCircleQuestion }] : []),
    ...(canSendFeedback ? [{ href: "/feedback/new", label: "Send feedback", text: "Report a bug or suggest an idea.", icon: MessageSquareHeart }] : []),
    { href: "/guidelines", label: "Community guidelines", text: "How we treat each other here.", icon: ShieldCheck },
  ];
  return (
    <aside aria-labelledby="still-stuck-title" className="rounded-2xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 lg:sticky lg:top-20 lg:self-start">
      <h2 id="still-stuck-title" className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight">
        <LifeBuoy aria-hidden className="size-5 text-teal-ink" />
        Still stuck?
      </h2>
      <ul className="mt-3 space-y-1">
        {ways.map(({ href, label, text, icon: Icon }) => (
          <li key={href}>
            <Link href={href} className="group/way -mx-2 flex items-start gap-3 rounded-lg px-2 py-2 outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50">
              <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{label}</span>
                <span className="block text-sm text-muted-foreground">{text}</span>
              </span>
              <ArrowRight aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover/way:opacity-100" />
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-3 border-t border-border/70 pt-3 text-sm text-muted-foreground">
        You can always talk to {CLUB.advisor.name}, the club {CLUB.advisor.title.toLowerCase()}, at a meeting.
      </p>
    </aside>
  );
}

export default async function HelpPage({ searchParams }: PageProps<"/hub/help">) {
  const viewer = await requireUser();
  const groups = helpFor(viewer);
  const topic = parseTopic((await searchParams).topic, groups);
  return (
    <>
      <PageHeader
        title="Help"
        description="Short answers for getting things done."
        emoji="light-bulb"
        tone="sun"
        breadcrumb={[{ label: "My Hub", href: "/hub" }, { label: "Help" }]}
      />
      <GuideCard role={viewer.role} />
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-12">
        <HelpBrowser key={topic ?? "all"} groups={groups} topic={topic} canAsk={can(viewer, "content.post")} />
        <StillStuck canAsk={can(viewer, "content.post")} canSendFeedback={can(viewer, "feedback.submit")} />
      </div>
    </>
  );
}
