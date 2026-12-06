import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Bot, LockKeyhole, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { FeedbackStatusBadge, KindBadge, NoticePill } from "@/modules/feedback/components/badges";
import { ContextList } from "@/modules/feedback/components/context-list";
import { Conversation } from "@/modules/feedback/components/conversation";
import { ReplyForm } from "@/modules/feedback/components/reply-form";
import { FEEDBACK_STATUS_META, FEEDBACK_STATUSES, type FeedbackStatus } from "@/modules/feedback/constants";
import { getMyFeedback } from "@/modules/feedback/queries";

export const metadata: Metadata = { title: "Feedback conversation" };

export default async function Page({ params }: PageProps<"/feedback/[number]">) {
  const user = await requireUser();
  const { number: raw } = await params;
  const item = /^\d{1,10}$/.test(raw) ? await getMyFeedback(user, Number(raw)) : null;
  if (!item) notFound();
  const me = { id: user.id, username: user.username, displayName: user.displayName, role: user.role, avatar: user.avatar };
  const steps: FeedbackStatus[] = FEEDBACK_STATUSES.filter((status) => status !== "declined");
  const reached = steps.indexOf(item.status);

  return (
    <>
      <PageHeader
        eyebrow={`Feedback #${item.number}`}
        title={item.title}
        emoji="thought-balloon"
        tone="berry"
        size="compact"
        breadcrumb={[{ label: "Feedback", href: "/feedback" }, { label: `#${item.number}` }]}
      />
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <KindBadge kind={item.kind} />
        <FeedbackStatusBadge status={item.status} />
        <NoticePill tone="ink"><LockKeyhole aria-hidden className="size-3.5" />Private</NoticePill>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0">
          <Conversation item={item} author={me} mode="member" />
          {can(user, "feedback.submit") && (
            <Section title="Add to the conversation" level={2} className="mt-10">
              <ReplyForm number={item.number} />
            </Section>
          )}
        </div>

        <aside className="grid h-fit gap-4">
          <section aria-labelledby="progress-title" className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
            <h2 id="progress-title" className="font-display text-lg font-semibold">Where it&apos;s at</h2>
            {item.status === "declined" ? (
              <p className="mt-3 text-sm text-muted-foreground">
                The team closed this one for now. Thank you for taking the time — every idea helps us decide what to build.
              </p>
            ) : (
              <ol className="mt-4 grid gap-3">
                {steps.map((status, index) => {
                  const meta = FEEDBACK_STATUS_META[status];
                  const done = index <= reached;
                  return (
                    <li key={status} className="flex items-start gap-3" aria-current={index === reached ? "step" : undefined}>
                      <span
                        aria-hidden
                        className={cn("mt-1 size-3 shrink-0 rounded-full ring-2", done ? cn(tone(meta.tone).fill, "ring-transparent") : "bg-background ring-border")}
                      />
                      <div className={cn("text-sm", !done && "text-muted-foreground")}>
                        <p className="font-semibold">{meta.label}{index === reached && <span className="sr-only"> (current)</span>}</p>
                        <p className="text-xs text-muted-foreground">{meta.description}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          {item.updates.length > 0 && (
            <section aria-labelledby="shipped-title" className="rounded-xl bg-leaf-soft/70 p-5 ring-1 ring-leaf/30">
              <h2 id="shipped-title" className="flex items-center gap-2 font-display text-lg font-semibold text-leaf-ink">
                <Sparkles aria-hidden className="size-5" />
                It shipped!
              </h2>
              <ul className="mt-2 grid gap-1.5 text-sm">
                {item.updates.map((update) => (
                  <li key={update.id}>
                    <Link href={`/feedback/updates#update-${update.id}`} className="font-medium text-leaf-ink underline underline-offset-4">
                      {update.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="shared-title" className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
            <h2 id="shared-title" className="font-display text-lg font-semibold">What you shared</h2>
            <div className="mt-3">
              <ContextList pagePath={item.pagePath} context={item.context} createdAt={item.createdAt} />
            </div>
          </section>

          <p className="flex gap-2 rounded-xl bg-grape-soft/60 p-4 text-xs leading-relaxed text-grape-ink">
            <Bot aria-hidden className="mt-0.5 size-4 shrink-0" />
            Replies marked AI come from the AI dev assistant that helps build this site. The club advisor can see everything it writes.
          </p>
        </aside>
      </div>
    </>
  );
}
