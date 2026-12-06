import Link from "next/link";
import { ArrowRight, CirclePause, Flag, Hourglass, MessageSquareHeart, ShieldCheck, Sparkles, Ticket, type LucideIcon } from "lucide-react";
import type { Tone } from "@/lib/tones";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import type { AdminOverview } from "../../queries";
import { plural } from "../../service";

export type AttentionItem = { key: string; icon: LucideIcon; tone: Tone; title: string; description: string; href: string; cta: string };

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

/** Action-oriented to-dos computed from the overview counts (only what the viewer can act on). */
export function attentionItems(overview: AdminOverview): AttentionItem[] {
  const items: AttentionItem[] = [];
  const { moderation, members, activeInvites, settings } = overview;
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
  if (activeInvites === 0 && settings?.registrationOpen) {
    items.push({
      key: "invites",
      icon: Ticket,
      tone: "sun",
      title: "No active invite codes",
      description: "Create one when a new student wants to join.",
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
