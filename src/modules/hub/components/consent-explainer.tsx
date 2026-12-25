import { Check, Hourglass } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { CLUB } from "@/config/club";
import { HubCard } from "./hub-section";

const NOW = ["Read everything in the club spaces", "Take lessons, quizzes, and challenges", "Join classes and meetings, and earn XP and badges"];
const SOON = ["Post in the forum and Q&A", "Turn in class assignments", "Write for the club blog"];

/**
 * For under-13 members whose parent/guardian consent is still pending: what works today, what
 * unlocks next, and how the advisor confirms it. (The shell also shows a one-line banner.)
 */
export function ConsentExplainer() {
  const advisor = CLUB.advisor;
  return (
    <HubCard className="bg-linear-to-br from-teal-soft via-card to-card p-0" role="region" aria-labelledby="consent-explainer-title">
      <div className="flex flex-col gap-5 p-5 sm:flex-row sm:gap-6 sm:p-6">
        <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-2xl bg-card shadow-xs ring-1 ring-foreground/8">
          <Emoji name="hourglass" size={36} decorative className="animate-float [--float-rotate:-6deg]" />
        </span>
        <div className="min-w-0 flex-1 space-y-4">
          <div className="space-y-1.5">
            <h2 id="consent-explainer-title" className="font-display text-xl font-semibold tracking-tight">
              Almost ready to post
            </h2>
            <p className="max-w-2xl text-[0.9375rem] text-muted-foreground">
              Because you&apos;re under 13, {advisor.name} needs the permission of a parent or guardian before you can post. Ask them to
              send her an email, or bring a signed note to a meeting. There&apos;s a lot you can do in the meantime.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-semibold tracking-[0.12em] text-leaf-ink uppercase">You can already</p>
              <ul className="space-y-1.5 text-sm">
                {NOW.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-leaf-ink" strokeWidth={2.5} />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold tracking-[0.12em] text-teal-ink uppercase">Unlocks after approval</p>
              <ul className="space-y-1.5 text-sm">
                {SOON.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Hourglass aria-hidden className="mt-0.5 size-4 shrink-0 text-teal-ink" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            For your parent or guardian: {advisor.name}&apos;s address is{" "}
            <a href={`mailto:${advisor.email}`} className="font-medium break-words text-primary underline underline-offset-4">
              {advisor.email}
            </a>
            . You&apos;ll get a notification as soon as posting is unlocked.
          </p>
        </div>
      </div>
    </HubCard>
  );
}
