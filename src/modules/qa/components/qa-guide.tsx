import { GraduationCap, ShieldCheck } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { CLUB } from "@/config/club";
import { REWARDS } from "@/lib/economy";

const STEPS = [
  { emoji: "red-question-mark", title: "Ask clearly", body: "One question per post, a clear title, and what you've already tried." },
  { emoji: "sparkling-heart", title: "Answer kindly", body: "Explain the why, add an example, and keep it encouraging." },
  { emoji: "thumbs-up", title: "Mark what helps", body: "Tap Helpful on answers that taught you something." },
  { emoji: "check-mark", title: "Accept the best", body: "The asker picks the answer that solved it, so others can find it fast." },
] as const;

/** Side rail on /qa: how it works, rewards, the advisor option and the safety promise. */
export function QaGuide() {
  return (
    <div className="grid gap-4">
      <section aria-labelledby="qa-how-title" className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
        <h2 id="qa-how-title" className="font-display text-lg font-semibold tracking-tight">How Q&amp;A works</h2>
        <ol className="mt-4 grid gap-4">
          {STEPS.map((step) => (
            <li key={step.title} className="flex gap-3">
              <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-sky-soft">
                <Emoji name={step.emoji} size={22} decorative />
              </span>
              <div>
                <p className="text-sm font-semibold">{step.title}</p>
                <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-5 rounded-lg bg-sun-soft/70 px-3 py-2.5 text-xs leading-relaxed text-sun-ink">
          <span className="font-semibold">Earn as you help:</span> +{REWARDS.qa_question.xp} XP for a question, +{REWARDS.qa_answer.xp} XP
          for an answer, and +{REWARDS.qa_answer_accepted.xp} XP when your answer is accepted.
        </p>
      </section>

      <section aria-labelledby="qa-advisor-title" className="rounded-xl bg-teal-soft/60 p-5 ring-1 ring-teal/20">
        <h2 id="qa-advisor-title" className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight text-teal-ink">
          <GraduationCap aria-hidden className="size-5" />
          Ask the advisor
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-teal-ink/90">
          Want a grown-up&apos;s take? Switch on <span className="font-semibold">Ask the advisor</span> when you post, and{" "}
          {CLUB.advisor.name} gets a notification. Everyone can still read and answer your question.
        </p>
      </section>

      <p className="flex gap-2.5 rounded-xl bg-muted/60 p-4 text-xs leading-relaxed text-muted-foreground">
        <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-teal-ink" />
        <span>
          Members-only and moderated. Never share personal details like your full name, address, phone number or schedule. See
          something unkind? Use <span className="font-semibold text-foreground">Report</span> — it&apos;s private.
        </span>
      </p>
    </div>
  );
}

const TIPS = [
  { title: "Make the title the question", body: "Start with “How…”, “What…” or “Why…” so people know exactly what you need." },
  { title: "Say where you're stuck", body: "What did you already try? What part is confusing? A small example helps." },
  { title: "Pick the right topics", body: "Topics help classmates who know that area find your question." },
  { title: "Keep it kind and private", body: "Never share personal details about yourself or anyone else." },
] as const;

const EXAMPLES = [
  "How can I make the conclusion of my persuasive essay stronger?",
  "What does a city council member actually do each week?",
  "Is it okay to glance at notes during a Table Topics speech?",
] as const;

/** Side rail on /qa/ask and the edit page: how to write a question that gets great answers. */
export function AskTips() {
  return (
    <div className="grid gap-4">
      <section aria-labelledby="qa-tips-title" className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
        <h2 id="qa-tips-title" className="font-display text-lg font-semibold tracking-tight">Tips for a great question</h2>
        <ol className="mt-4 grid gap-3.5">
          {TIPS.map((tip, index) => (
            <li key={tip.title} className="flex gap-3">
              <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-sky-soft text-xs font-semibold text-sky-ink tabular-nums">
                {index + 1}
              </span>
              <div>
                <p className="text-sm font-semibold">{tip.title}</p>
                <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{tip.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <section aria-labelledby="qa-examples-title" className="rounded-xl bg-sky-soft/50 p-5 ring-1 ring-sky/25">
        <h2 id="qa-examples-title" className="flex items-center gap-2 font-display text-base font-semibold tracking-tight text-sky-ink">
          <Emoji name="light-bulb" size={20} decorative />
          Questions that get great answers
        </h2>
        <ul className="mt-3 grid gap-2 text-sm leading-relaxed text-foreground/90">
          {EXAMPLES.map((example) => (
            <li key={example} className="rounded-lg bg-card/80 px-3 py-2 shadow-xs ring-1 ring-foreground/5">{example}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
