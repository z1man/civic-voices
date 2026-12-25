"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { celebrate } from "@/components/shared/celebrate";
import { Emoji } from "@/components/shared/emoji";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { AvatarConfig } from "@/lib/auth/types";
import { cn } from "@/lib/utils";

const AREAS = [
  { emoji: "school", title: "Classes & courses", text: "Live sessions, assignments, and lessons at your own pace", tone: "bg-teal-soft" },
  { emoji: "speech-balloon", title: "Community", text: "Forum, Q&A, and a library of useful links", tone: "bg-sky-soft" },
  { emoji: "confetti-ball", title: "Meetings & events", text: "RSVP, sign up, check in, and volunteer", tone: "bg-coral-soft" },
  { emoji: "calendar", title: "Your calendar", text: "Everything that's coming up and due", tone: "bg-grape-soft" },
] as const;

const GUEST_AREAS = [
  { emoji: "open-book", title: "Courses & practice", text: "Take whole courses and try the quizzes", tone: "bg-teal-soft" },
  { emoji: "high-voltage", title: "Live quizzes", text: "Play along with the PIN on the screen", tone: "bg-sun-soft" },
  { emoji: "speech-balloon", title: "Community", text: "Read the forum, Q&A, and the library", tone: "bg-sky-soft" },
  { emoji: "confetti-ball", title: "Meetings & events", text: "See what's coming up and what was decided", tone: "bg-coral-soft" },
] as const;

const SAFETY = [
  { emoji: "lock", text: "Keep personal info private — no full names, emails, phone numbers, or addresses." },
  { emoji: "speech-balloon", text: "There are no private messages. Every conversation happens in moderated club spaces." },
  { emoji: "triangular-flag", text: "See something unkind or unsafe? Use the Report button and a moderator will help." },
  { emoji: "sparkling-heart", text: "Be kind, curious, and respectful — that's what makes this club work." },
] as const;

const STEP_COUNT = 3;

export type WelcomeDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** First name for the greeting. */
  name: string;
  avatar: AvatarConfig;
  consentPending: boolean;
  /** Parents and guest speakers look around: only show what is open to them. */
  guest: boolean;
};

/** Three-step onboarding shown once after sign-up (`/hub?welcome=1`): what's here, safety, avatar. */
export function WelcomeDialog({ open, onOpenChange, name, avatar, consentPending, guest }: WelcomeDialogProps) {
  const [step, setStep] = useState(0);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const celebrated = useRef(false);
  const last = step === STEP_COUNT - 1;

  useEffect(() => {
    if (!open || celebrated.current) return;
    celebrated.current = true;
    void celebrate("burst");
  }, [open]);

  function goTo(next: number) {
    setStep(next);
    // Move focus to the new step's title so screen readers announce it.
    requestAnimationFrame(() => titleRef.current?.focus());
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-lg">
        <div aria-hidden className="pattern-dots pattern-fade-b pointer-events-none absolute inset-x-0 top-0 h-32 opacity-70" />
        <div className="relative px-6 pt-7 pb-5 sm:px-7">
          {step === 0 && (
            <>
              <DialogHeader className="items-center text-center">
                <Emoji name="party-popper" size={64} decorative priority className="animate-pop" />
                <DialogTitle ref={titleRef} tabIndex={-1} className="mt-2 font-display text-2xl font-semibold tracking-tight outline-none">
                  Welcome to Civic Voices, {name}!
                </DialogTitle>
                <DialogDescription className="text-[0.9375rem]">
                  {guest
                    ? "You're here as a guest. This is your hub, and here's what is open to you."
                    : "This is your hub — your home base between club meetings. Here's what you'll find."}
                </DialogDescription>
              </DialogHeader>
              <ul className="mt-6 grid grid-cols-2 gap-3">
                {(guest ? GUEST_AREAS : AREAS).map((area) => (
                  <li key={area.title} className="flex flex-col gap-2 rounded-xl bg-card p-3.5 ring-1 ring-foreground/8">
                    <span aria-hidden className={cn("grid size-10 place-items-center rounded-lg", area.tone)}>
                      <Emoji name={area.emoji} size={26} decorative />
                    </span>
                    <span className="font-display text-base leading-tight font-semibold">{area.title}</span>
                    <span className="text-xs text-muted-foreground">{area.text}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-center text-xs text-muted-foreground">
                Looking for something? Press Ctrl + K (or the search button) on any page. The{" "}
                <Link href={guest ? "/guide/visitors/guest-account" : "/guide/students"} target="_blank" className="font-medium text-primary underline underline-offset-4">
                  user guide
                </Link>{" "}
                shows you how everything works.
              </p>
            </>
          )}

          {step === 1 && (
            <>
              <DialogHeader className="items-center text-center">
                <Emoji name="shield" size={60} decorative className="animate-pop" />
                <DialogTitle ref={titleRef} tabIndex={-1} className="mt-2 font-display text-2xl font-semibold tracking-tight outline-none">
                  Safe and kind, together
                </DialogTitle>
                <DialogDescription className="text-[0.9375rem]">A few promises that keep Civic Voices a great place to be.</DialogDescription>
              </DialogHeader>
              <ul className="mt-6 space-y-3">
                {SAFETY.map((rule) => (
                  <li key={rule.text} className="flex items-start gap-3 text-sm">
                    <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted">
                      <Emoji name={rule.emoji} size={20} decorative />
                    </span>
                    <span className="pt-1.5">{rule.text}</span>
                  </li>
                ))}
              </ul>
              {consentPending && (
                <p className="mt-4 rounded-lg bg-teal-soft px-3.5 py-2.5 text-sm text-teal-ink">
                  You can post once the advisor confirms permission with your parent or guardian. Until then, you can read and learn.
                </p>
              )}
              <p className="mt-4 text-sm text-muted-foreground">
                Read the full{" "}
                <Link href="/guidelines" target="_blank" rel="noopener" className="font-medium text-primary underline underline-offset-4">
                  community guidelines
                </Link>
                .
              </p>
            </>
          )}

          {step === 2 && (
            <>
              <DialogHeader className="items-center text-center">
                <UserAvatar avatar={avatar} size="2xl" className="animate-pop shadow-md" />
                <DialogTitle ref={titleRef} tabIndex={-1} className="mt-3 font-display text-2xl font-semibold tracking-tight outline-none">
                  Make it yours
                </DialogTitle>
                <DialogDescription className="text-[0.9375rem]">
                  Your avatar appears next to your name all around the club. Pick an animal and a color — you can change it
                  any time. (We never use photos.)
                </DialogDescription>
              </DialogHeader>
              <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
                <Button asChild size="lg">
                  <Link href="/hub/settings#avatar" onClick={() => onOpenChange(false)}>
                    Choose my avatar
                    <ArrowRight aria-hidden data-icon="inline-end" />
                  </Link>
                </Button>
                <Button type="button" variant="outline" size="lg" onClick={() => onOpenChange(false)}>
                  Maybe later
                </Button>
              </div>
            </>
          )}
        </div>

        <DialogFooter className="flex-row items-center justify-between gap-3 border-t border-border/70 bg-muted/40 px-6 py-3 sm:justify-between sm:px-7">
          <div className="flex items-center gap-1.5" aria-hidden>
            {Array.from({ length: STEP_COUNT }, (_, i) => (
              <span
                key={i}
                className={cn("h-1.5 rounded-full transition-all duration-300", i === step ? "w-5 bg-primary" : "w-1.5 bg-foreground/20")}
              />
            ))}
          </div>
          <span className="sr-only">
            Step {step + 1} of {STEP_COUNT}
          </span>
          <div className="flex items-center gap-2">
            {step > 0 && (
              <Button type="button" variant="ghost" size="sm" onClick={() => goTo(step - 1)}>
                <ArrowLeft aria-hidden data-icon="inline-start" />
                Back
              </Button>
            )}
            {!last ? (
              <Button type="button" size="sm" onClick={() => goTo(step + 1)}>
                Next
                <ArrowRight aria-hidden data-icon="inline-end" />
              </Button>
            ) : (
              <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
                Go to my hub
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
