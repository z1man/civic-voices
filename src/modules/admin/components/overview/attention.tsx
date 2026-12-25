import Link from "next/link";
import {
  ArrowRight,
  CircleCheckBig,
  CirclePause,
  EyeOff,
  Flag,
  HandHeart,
  Hourglass,
  LibraryBig,
  Lightbulb,
  MessageSquareHeart,
  Newspaper,
  Presentation,
  ShieldCheck,
  Sparkles,
  Ticket,
  type LucideIcon,
} from "lucide-react";
import type { Tone } from "@/lib/tones";
import { tone } from "@/lib/tones";
import { formatTimeRange } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { StaffClassList } from "@/modules/classes/staff/queries";
import { hoursLabel } from "@/modules/volunteer/service";
import type { AdminOverview } from "../../queries";
import { plural } from "../../service";

export type AttentionItem = { key: string; icon: LucideIcon; tone: Tone; title: string; description: string; href: string; cta: string };

/** To-dos from community modules (zeros / null when the viewer can't act on them). */
export type ModuleAttention = {
  /** From the blog's `countReviewPosts`. */
  blog: { actionable: number; takedownRequests: number };
  /** From `getVolunteerAttention`. */
  volunteer: { pending: number; pendingHours: number } | null;
};

const NO_MODULE_ATTENTION: ModuleAttention = { blog: { actionable: 0, takedownRequests: 0 }, volunteer: null };

/** Feedback waiting for the advisor (null when the viewer can't manage feedback). */
export function feedbackAttentionItems(feedback: { new: number; needsReply: number } | null): AttentionItem[] {
  if (!feedback || feedback.needsReply === 0) return [];
  return [
    {
      key: "feedback",
      icon: MessageSquareHeart,
      tone: "berry",
      title: `${plural(feedback.needsReply, "feedback message")} waiting for a reply`,
      description: feedback.new > 0 ? `${feedback.new} new. Members get notified when you or the AI dev assistant answer.` : "Members are waiting to hear back.",
      href: "/admin/feedback?view=needs-reply",
      cta: "Reply",
    },
  ];
}

/** Teaching to-dos: today's sessions and work waiting for a grade, only in classes the viewer teaches. */
export function teachingAttentionItems({ classes, today }: StaffClassList, now: Date = new Date()): AttentionItem[] {
  const taught = classes.filter((card) => card.teaching && card.status === "active");
  const items = today
    .filter((session) => taught.some((card) => card.id === session.classId) && session.endsAt.getTime() > now.getTime())
    .map(
      (session): AttentionItem => ({
        key: `session-${session.id}`,
        icon: Presentation,
        tone: "grape",
        title: `You teach today: ${session.title}`,
        description: [session.classTitle, formatTimeRange(session.startsAt, session.endsAt), session.room ? "Online" : session.place].filter(Boolean).join(" · "),
        href: `/admin/classes/${session.classId}/sessions/${session.id}`,
        cta: "Open",
      }),
    );
  const waiting = taught.filter((card) => card.waiting > 0).sort((a, b) => b.waiting - a.waiting);
  if (waiting.length > 0) {
    const total = waiting.reduce((sum, card) => sum + card.waiting, 0);
    items.push({
      key: "grading",
      icon: CircleCheckBig,
      tone: "grape",
      title: `${plural(total, "piece")} of class work to grade`,
      description: waiting.length === 1 ? `Turned in for ${waiting[0].title}.` : `In ${waiting.map((card) => card.title).join(", ")}.`,
      href: waiting.length === 1 ? `/admin/classes/${waiting[0].id}` : "/admin/classes",
      cta: "Grade",
    });
  }
  return items;
}

/** Library links nobody has checked for a long time. */
export function libraryAttentionItems(library: { dueForCheck: number } | null): AttentionItem[] {
  if (!library || library.dueForCheck === 0) return [];
  return [
    {
      key: "library",
      icon: LibraryBig,
      tone: "leaf",
      title: `${plural(library.dueForCheck, "library link")} to check`,
      description: "Open them and confirm they still work and still fit our members.",
      href: "/admin/resources?view=check",
      cta: "Check",
    },
  ];
}

/** Members' event ideas that nobody has answered. Ideas waiting for approval are in the moderation queue. */
export function ideaAttentionItems(open: number): AttentionItem[] {
  if (open === 0) return [];
  return [
    {
      key: "ideas",
      icon: Lightbulb,
      tone: "sun",
      title: `${plural(open, "event idea")} without an answer`,
      description: "Members can vote for ideas. Plan the good ones, or say kindly why not.",
      href: "/admin/events/ideas",
      cta: "Answer",
    },
  ];
}

/** Action-oriented to-dos computed from the overview counts (only what the viewer can act on), most urgent first. */
export function attentionItems(overview: AdminOverview, modules: ModuleAttention = NO_MODULE_ATTENTION): AttentionItem[] {
  const items: AttentionItem[] = [];
  const { moderation, members, activeInvites, settings } = overview;
  const { blog, volunteer } = modules;
  if (moderation && moderation.queue.total > 0) {
    items.push({
      key: "queue",
      icon: ShieldCheck,
      tone: "teal",
      title: `${plural(moderation.queue.total, "post")} waiting for approval`,
      description: "Members are waiting to see their posts go live.",
      href: "/admin/moderation",
      cta: "Review",
    });
  }
  if (moderation && moderation.openReports > 0) {
    items.push({
      key: "reports",
      icon: Flag,
      tone: "coral",
      title: `${plural(moderation.openReports, "open report")}`,
      description: "Confidential reports from members.",
      href: "/admin/reports",
      cta: "Look",
    });
  }
  if (blog.takedownRequests > 0) {
    const one = blog.takedownRequests === 1;
    items.push({
      key: "blog-takedown",
      icon: EyeOff,
      tone: "coral",
      title: `${plural(blog.takedownRequests, "blog takedown request")}`,
      description: one ? "A writer asked to take their published post down. Please unpublish it." : "Writers asked to take their published posts down. Please unpublish them.",
      href: "/admin/blog?status=published",
      cta: "Unpublish",
    });
  }
  if (members && members.consentPending > 0) {
    items.push({
      key: "consent",
      icon: Hourglass,
      tone: "sun",
      title: `${plural(members.consentPending, "member")} waiting for parent consent`,
      description: "They can't post until you confirm a parent or guardian said yes.",
      href: "/admin/users?consent=pending",
      cta: "Confirm",
    });
  }
  if (blog.actionable > 0) {
    items.push({
      key: "blog",
      icon: Newspaper,
      tone: "ink",
      title: `${plural(blog.actionable, "blog post")} waiting for review`,
      description: "Writers are waiting for you to publish their post or send a kind note.",
      href: "/admin/blog",
      cta: "Review",
    });
  }
  if (volunteer && volunteer.pending > 0) {
    items.push({
      key: "volunteer",
      icon: HandHeart,
      tone: "leaf",
      title: `${plural(volunteer.pending, "volunteer log")} to approve`,
      description: `${hoursLabel(volunteer.pendingHours)} of service waiting for your OK.`,
      href: "/admin/volunteer",
      cta: "Approve",
    });
  }
  if (settings && !settings.registrationOpen) {
    items.push({
      key: "registration",
      icon: CirclePause,
      tone: "coral",
      title: "Sign-ups are paused",
      description: "Invite codes won't work until you reopen sign-ups.",
      href: "/admin/settings#switches",
      cta: "Open",
    });
  }
  // Only at the very beginning. Later, it's normal that there is no code until someone wants to join.
  const nobodyJoined = members !== null && members.total === members.byRole.admin;
  if (activeInvites === 0 && settings?.registrationOpen && nobodyJoined) {
    items.push({
      key: "invites",
      icon: Ticket,
      tone: "sun",
      title: "No active invite codes",
      description: "Nobody has joined yet. Create a code for your first members.",
      href: "/admin/invites#create",
      cta: "Create",
    });
  }
  return items;
}

export function AttentionCard({ items, className }: { items: AttentionItem[]; className?: string }) {
  return (
    <section aria-labelledby="attention-title" className={cn("flex flex-col rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-6", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="attention-title" className="font-display text-xl font-semibold tracking-tight">
          Needs your attention
        </h2>
        {items.length > 0 && <span className="text-sm text-muted-foreground tabular-nums">{plural(items.length, "thing")}</span>}
      </div>
      {items.length > 0 ? (
        <ul className="mt-4 grid gap-2">
          {items.map((item) => {
            const t = tone(item.tone);
            const Icon = item.icon;
            return (
              <li key={item.key}>
                <Link
                  href={item.href}
                  className="group/attn flex items-center gap-3.5 rounded-lg px-3 py-3 ring-1 ring-foreground/8 transition-colors outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-lg", t.softBg)}>
                    <Icon className={cn("size-5", t.text)} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[0.9375rem] leading-snug font-semibold text-foreground">{item.title}</span>
                    <span className="block text-sm text-muted-foreground">{item.description}</span>
                  </span>
                  <span className="hidden shrink-0 items-center gap-1 text-sm font-semibold text-primary sm:inline-flex">
                    {item.cta}
                    <ArrowRight aria-hidden className="size-4 transition-transform group-hover/attn:translate-x-0.5" />
                  </span>
                  <ArrowRight aria-hidden className="size-4 shrink-0 text-muted-foreground sm:hidden" />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="mt-4 flex items-center gap-3.5 rounded-lg bg-leaf-soft/60 px-4 py-4 ring-1 ring-leaf/25 lg:my-auto">
          <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-card">
            <Sparkles className="size-5 text-leaf-ink" />
          </span>
          <p className="text-sm text-foreground">
            <span className="font-semibold">You&apos;re all caught up.</span> Nothing is waiting for review, and no one needs anything from
            you right now.
          </p>
        </div>
      )}
    </section>
  );
}
