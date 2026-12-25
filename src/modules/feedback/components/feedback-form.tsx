"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bot, LockKeyhole, Send } from "lucide-react";
import { useActionForm } from "@/components/auth/use-action-form";
import { Emoji } from "@/components/shared/emoji";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { CLUB } from "@/config/club";
import { cn } from "@/lib/utils";
import { createFeedbackAction, type CreateFeedbackState } from "../actions";
import { FEEDBACK_KIND_META, FEEDBACK_KINDS, FEEDBACK_LIMITS, type FeedbackKind } from "../constants";

type Device = { viewport: string; theme: "light" | "dark"; reducedMotion: boolean };

function subscribeDevice(onChange: () => void) {
  window.addEventListener("resize", onChange);
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => {
    window.removeEventListener("resize", onChange);
    observer.disconnect();
  };
}

function deviceSnapshot(): string {
  const dark = document.documentElement.classList.contains("dark");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return `${window.innerWidth}x${window.innerHeight}|${dark ? "dark" : "light"}|${reduced ? 1 : 0}`;
}

function parseDevice(snapshot: string | null): Device | null {
  if (!snapshot) return null;
  const [viewport, theme, reduced] = snapshot.split("|");
  return { viewport, theme: theme === "dark" ? "dark" : "light", reducedMotion: reduced === "1" };
}

export type FeedbackFormProps = {
  /** The in-app page the feedback is about (no query string). */
  pagePath: string | null;
  defaultKind?: FeedbackKind;
  /** Called with the new feedback number; without it the form navigates to the conversation. */
  onSuccess?: (number: number) => void;
  onCancel?: () => void;
  autoFocus?: boolean;
  className?: string;
};

export function FeedbackForm({ pagePath, defaultKind = "bug", onSuccess, onCancel, autoFocus, className }: FeedbackFormProps) {
  const router = useRouter();
  const id = useId();
  const { state, pending, formProps } = useActionForm<CreateFeedbackState>(createFeedbackAction, null);
  const device = parseDevice(useSyncExternalStore(subscribeDevice, deviceSnapshot, () => null));
  const [attach, setAttach] = useState(true);
  const [length, setLength] = useState(0);
  const handled = useRef<CreateFeedbackState>(null);

  useEffect(() => {
    if (!state?.ok || handled.current === state) return;
    handled.current = state;
    if (onSuccess) onSuccess(state.data.number);
    else router.push(`/feedback/${state.data.number}`);
  }, [state, onSuccess, router]);

  const bodyError = getFieldError(state, "body");
  const titleError = getFieldError(state, "title");
  const kindError = getFieldError(state, "kind");
  const contextSummary = [
    pagePath ? `Page ${pagePath}` : null,
    device ? `screen ${device.viewport.replace("x", "×")}` : null,
    device ? `${device.theme} mode` : null,
    "browser type",
  ].filter(Boolean).join(" · ");

  return (
    <form {...formProps} className={cn("grid gap-5", className)} noValidate>
      <FormMessage result={state && !state.ok ? state : null} />

      <fieldset className="grid gap-2" aria-describedby={kindError ? `${id}-kind-error` : undefined}>
        <legend className="mb-2 text-sm font-medium">What is it about?</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {FEEDBACK_KINDS.map((kind) => {
            const meta = FEEDBACK_KIND_META[kind];
            return (
              <label
                key={kind}
                className={cn(
                  "relative flex cursor-pointer flex-col items-start gap-1.5 rounded-xl bg-card p-3 ring-1 ring-foreground/10 transition-colors hover:bg-muted",
                  "has-[:checked]:bg-primary/5 has-[:checked]:ring-2 has-[:checked]:ring-primary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
                )}
              >
                <input type="radio" name="kind" value={kind} defaultChecked={kind === defaultKind} disabled={pending} className="sr-only" />
                <Emoji name={meta.emoji} size={28} decorative />
                <span className="text-sm leading-tight font-semibold">{meta.label}</span>
                <span className="hidden text-xs leading-snug text-muted-foreground sm:block">{meta.hint}</span>
              </label>
            );
          })}
        </div>
        <FieldError id={`${id}-kind-error`}>{kindError}</FieldError>
      </fieldset>

      <Field>
        <FieldLabel htmlFor={`${id}-body`}>Tell us more</FieldLabel>
        <Textarea
          id={`${id}-body`}
          name="body"
          rows={4}
          required
          minLength={FEEDBACK_LIMITS.bodyMin}
          maxLength={FEEDBACK_LIMITS.body}
          autoFocus={autoFocus}
          disabled={pending}
          onChange={(event) => setLength(event.target.value.length)}
          placeholder="What happened, and what did you expect? Or: what would make the site better for you?"
          aria-invalid={!!bodyError}
          aria-describedby={`${id}-body-help ${id}-body-error`}
          className="min-h-28"
        />
        <p id={`${id}-body-help`} className="flex justify-between gap-3 text-xs text-muted-foreground">
          <span>Steps to repeat a problem help a lot.</span>
          <span aria-live="polite" className="tabular-nums">{length.toLocaleString("en-US")} / {FEEDBACK_LIMITS.body.toLocaleString("en-US")}</span>
        </p>
        <FieldError id={`${id}-body-error`}>{bodyError}</FieldError>
      </Field>

      <Field>
        <FieldLabel htmlFor={`${id}-title`}>
          Short summary <span className="font-normal text-muted-foreground">(optional)</span>
        </FieldLabel>
        <Input
          id={`${id}-title`}
          name="title"
          maxLength={FEEDBACK_LIMITS.title}
          disabled={pending}
          className="h-10"
          placeholder="e.g. The quiz timer froze on my phone"
          aria-invalid={!!titleError}
          aria-describedby={`${id}-title-error`}
        />
        <FieldError id={`${id}-title-error`}>{titleError}</FieldError>
      </Field>

      <div className="flex items-start gap-3 rounded-xl bg-muted/50 p-3.5">
        <Checkbox
          id={`${id}-context`}
          checked={attach}
          onCheckedChange={(value) => setAttach(value === true)}
          disabled={pending}
          className="mt-0.5"
        />
        <div className="grid gap-0.5">
          <label htmlFor={`${id}-context`} className="cursor-pointer text-sm font-medium">Attach page and device details</label>
          <p className="text-xs text-muted-foreground">{contextSummary}. It helps us find the problem faster.</p>
        </div>
      </div>
      {attach && <input type="hidden" name="includeContext" value="on" />}
      {attach && pagePath && <input type="hidden" name="pagePath" value={pagePath} />}
      {attach && device && (
        <>
          <input type="hidden" name="viewport" value={device.viewport} />
          <input type="hidden" name="theme" value={device.theme} />
          <input type="hidden" name="reducedMotion" value={device.reducedMotion ? "true" : "false"} />
        </>
      )}

      <div className="flex gap-2.5 rounded-xl bg-secondary px-3.5 py-3 text-[0.8125rem] leading-relaxed text-secondary-foreground">
        <LockKeyhole aria-hidden className="mt-0.5 size-4 shrink-0" />
        <p>
          <span className="font-semibold">Private.</span> Only you, the club advisor, and the{" "}
          <span className="inline-flex items-baseline gap-1 font-medium"><Bot aria-hidden className="size-3.5 self-center" />AI dev assistant</span>{" "}
          that helps build this site can read it. Please leave out personal details like your full name, address, or phone number. To report a post,
          use the <span className="font-medium">Report</span> button on it instead. If it&apos;s about a person, talk to {CLUB.advisor.name}.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3">
        {onCancel ? (
          <Button type="button" variant="ghost" size="lg" onClick={onCancel} disabled={pending}>Cancel</Button>
        ) : (
          <Button asChild variant="ghost" size="lg"><Link href="/feedback">Cancel</Link></Button>
        )}
        <Button type="submit" size="lg" disabled={pending} aria-busy={pending || undefined}>
          {pending ? <Spinner aria-hidden data-icon="inline-start" /> : <Send aria-hidden data-icon="inline-start" />}
          {pending ? "Sending…" : "Send feedback"}
        </Button>
      </div>
    </form>
  );
}
