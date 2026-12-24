import { Emoji } from "@/components/shared/emoji";
import { ChapterLabel } from "@/components/shared/chapter-label";
import type { Tone } from "@/lib/tones";

const STEPS: { label: string; title: string; text: string; emoji: string; tone: Tone }[] = [
  { label: "Read", title: "A short lesson", text: "Plain language and real examples, short enough to finish in one sitting.", emoji: "open-book", tone: "teal" },
  { label: "Try", title: "Something to do", text: "An activity to do on your own, with a partner, or at a club meeting.", emoji: "writing-hand", tone: "coral" },
  { label: "Check", title: "Three quick questions", text: "Every answer comes with an explanation. It's there to help you learn, so nobody fails.", emoji: "light-bulb", tone: "sun" },
  { label: "Keep", title: "Notes and a certificate", text: "Private notes for each lesson, and a certificate to print when you finish the course.", emoji: "scroll", tone: "grape" },
];

/** How a course works, in four steps. */
export function LessonSteps() {
  return (
    <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {STEPS.map((step, index) => (
        <li key={step.label} className="rounded-2xl bg-card p-6 shadow-xs ring-1 ring-foreground/8">
          <div className="flex items-start justify-between gap-3">
            <ChapterLabel number={index + 1} label={step.label} tone={step.tone} />
            <Emoji name={step.emoji} size={40} decorative className="-mt-1 -mr-1 shrink-0" />
          </div>
          <h3 className="mt-3 font-display text-xl font-semibold tracking-tight">{step.title}</h3>
          <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted-foreground">{step.text}</p>
        </li>
      ))}
    </ol>
  );
}
