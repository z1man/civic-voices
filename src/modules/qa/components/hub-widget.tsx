import Link from "next/link";
import { ArrowRight, GraduationCap } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { RelativeTime } from "@/components/shared/relative-time";
import { can } from "@/lib/auth/permissions";
import { HubCard, HubSection } from "@/modules/hub/components/hub-section";
import type { HubWidgetProps } from "@/modules/hub/widgets";
import { QA_TAG_META } from "../constants";
import { listQuestionsToHelp } from "../queries";

/**
 * Hub widget "Questions you could help with": published, unanswered questions from other members.
 * Renders nothing for accounts that can't answer, or when every question already has an answer.
 */
export async function QaHubWidget({ user }: HubWidgetProps) {
  if (!can(user, "content.post")) return null;
  const { questions, total } = await listQuestionsToHelp(user, 3);
  if (questions.length === 0) return null;
  return (
    <HubSection
      id="qa-help"
      eyebrow={"Q&A"}
      emoji="red-question-mark"
      tone="sky"
      title="Questions you could help with"
      description={total === 1 ? "A classmate is waiting for an answer." : `${total} classmates' questions are waiting for an answer.`}
      href="/qa?filter=unanswered"
      linkLabel="All unanswered"
    >
      <HubCard className="p-0">
        <ul className="divide-y divide-border/70">
          {questions.map((question) => {
            const meta = QA_TAG_META[question.tags[0] ?? "other"];
            return (
              <li key={question.id}>
                <Link
                  href={`/qa/${question.id}#answer-form`}
                  className="group flex items-center gap-4 px-5 py-4 outline-none transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
                >
                  <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-lg bg-sky-soft">
                    <Emoji name={meta.emoji} size={24} decorative />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 font-medium text-foreground group-hover:text-primary">{question.title}</span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                      <span>{meta.label}</span>
                      <span aria-hidden>·</span>
                      <span>{question.author.displayName}</span>
                      <span aria-hidden>·</span>
                      <RelativeTime date={question.createdAt} />
                      {question.askAdvisor && (
                        <span className="inline-flex items-center gap-1 font-medium text-teal-ink">
                          <span aria-hidden>·</span>
                          <GraduationCap aria-hidden className="size-3.5" />
                          Advisor
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="hidden shrink-0 items-center gap-1 text-sm font-medium text-primary sm:inline-flex">
                    Answer
                    <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </HubCard>
    </HubSection>
  );
}
