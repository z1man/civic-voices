import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { plural } from "@/lib/text";
import { questionTag } from "../constants";

type Quiz = { slug: string; title: string; questionCount: number };

function ExtraLink({ href, title, description, emoji }: { href: string; title: string; description: string; emoji: string }) {
  return (
    <Link href={href} className="group flex min-w-0 items-start gap-3 rounded-xl p-4 ring-1 ring-foreground/10 transition-colors outline-none hover:bg-card focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none">
      <Emoji name={emoji} size={28} decorative className="shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[0.9375rem] font-semibold group-hover:text-primary">
          {title}
          <ArrowRight aria-hidden className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary motion-reduce:transition-none" />
        </span>
        <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">{description}</span>
      </span>
    </Link>
  );
}

/** What to do with a lesson or course besides reading on: practice its topic, or ask about it. */
export function LessonExtras({ course, askAbout, quiz, about = "lesson" }: {
  course: Parameters<typeof questionTag>[0];
  about?: "lesson" | "course";
  /** Path of the page a question would be about; leave out for people who can't post. */
  askAbout?: string;
  /** The published practice quiz on this course's topic, if there is one. */
  quiz?: Quiz | null;
}) {
  if (!askAbout && !quiz) return null;
  return (
    <section aria-labelledby="lesson-extras-title">
      <h2 id="lesson-extras-title" className="mb-3 font-display text-lg font-semibold">Go further</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {quiz && (
          <ExtraLink href={`/practice/${quiz.slug}`} emoji="bullseye" title="Practice this topic"
            description={`${quiz.title}: ${plural(quiz.questionCount, "question")}, no timer`} />
        )}
        {askAbout && (
          <ExtraLink href={`/qa/ask?${new URLSearchParams({ about: askAbout, tag: questionTag(course) })}`} emoji="red-question-mark"
            title={`Ask about this ${about}`} description="Your question links back here, so others see what it's about." />
        )}
      </div>
    </section>
  );
}
