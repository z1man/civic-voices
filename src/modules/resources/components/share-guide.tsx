import { Check } from "lucide-react";
import { REWARDS } from "@/lib/economy";
import { rewardPhrase } from "@/lib/reward-text";

const STEPS = [
  "You send it. Only you and the moderators can see it.",
  "A club leader or the advisor opens the link or reads your guide.",
  `If it's a good fit, it joins the library with your display name on it. You get a notification and ${rewardPhrase(REWARDS.resource_shared)}.`,
  "If it isn't, we tell you privately. You can change it and send it again.",
];

const GOOD = [
  "It helped you, and you can say how",
  "Free to use, with no account needed",
  "Right for grades 6 to 11",
  "Safe to open at school",
];

/** Beside the share form: how review works and what gets approved. */
export function ShareGuide() {
  return (
    <div className="grid gap-4">
      <section aria-labelledby="share-next" className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
        <h2 id="share-next" className="text-lg font-semibold tracking-tight">What happens next</h2>
        <ol className="mt-3 grid gap-3 text-sm leading-relaxed">
          {STEPS.map((step, index) => (
            <li key={step} className="flex gap-3">
              <span aria-hidden className="mt-px grid size-5 shrink-0 place-items-center rounded-full bg-leaf-soft text-xs font-semibold text-leaf-ink tabular-nums">{index + 1}</span>
              <span className="min-w-0">{step}</span>
            </li>
          ))}
        </ol>
      </section>
      <section aria-labelledby="share-good" className="rounded-xl bg-leaf-soft/50 p-5 ring-1 ring-leaf/20">
        <h2 id="share-good" className="text-base font-semibold tracking-tight">What gets approved</h2>
        <ul className="mt-3 grid gap-2 text-sm leading-relaxed">
          {GOOD.map((line) => (
            <li key={line} className="flex gap-2.5">
              <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-leaf-ink" />
              {line}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
