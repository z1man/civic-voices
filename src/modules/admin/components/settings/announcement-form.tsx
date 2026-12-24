"use client";

import { useId, useState } from "react";
import { Megaphone, Trash2 } from "lucide-react";
import { useActionForm } from "@/components/auth/use-action-form";
import { AnnouncementBanner } from "@/components/app/shell-banners";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import type { Announcement } from "@/lib/settings";
import { cn } from "@/lib/utils";
import { clearAnnouncementAction, saveAnnouncementAction } from "../../actions";

const TEXT_MAX = 280;

const TONES: { value: Announcement["tone"]; label: string; hint: string }[] = [
  { value: "info", label: "News", hint: "Meeting updates and reminders" },
  { value: "celebrate", label: "Celebration", hint: "Wins, milestones, shout-outs" },
  { value: "warning", label: "Important", hint: "Cancellations and urgent changes" },
];

/**
 * Edit, preview, show and remove the members-area site banner. `hidden`: members don't see the saved one right now,
 * because the announcement it links to isn't out yet or is over.
 */
export function AnnouncementForm({ current, hidden = null }: { current: Announcement | null; hidden?: "waiting" | "over" | null }) {
  const { state, pending, formProps } = useActionForm(saveAnnouncementAction, null);
  const [text, setText] = useState(current?.text ?? "");
  const [href, setHref] = useState(current?.href ?? "");
  const [tone, setTone] = useState<Announcement["tone"]>(current?.tone ?? "info");
  const id = useId();
  const textError = getFieldError(state, "text");
  const hrefError = getFieldError(state, "href");
  const isSaved = !!current && current.text === text.trim() && (current.href ?? "") === href.trim() && current.tone === tone;
  const isLive = isSaved && !hidden;
  const preview: Announcement = { text: text.trim() || "Your message will appear here.", href: href.trim() || undefined, tone };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-8">
      <form {...formProps} noValidate className="grid content-start gap-5">
        <input type="hidden" name="tone" value={tone} />
        <Field data-invalid={textError ? true : undefined}>
          <FieldLabel htmlFor={`${id}-text`}>Message</FieldLabel>
          <Textarea
            id={`${id}-text`}
            name="text"
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={TEXT_MAX}
            rows={3}
            placeholder="e.g. No meeting next Tuesday — see you on the 19th!"
            aria-invalid={textError ? true : undefined}
            aria-describedby={`${id}-text-count${textError ? ` ${id}-text-error` : ""}`}
            className="bg-card"
          />
          <p id={`${id}-text-count`} className="text-right text-xs text-muted-foreground tabular-nums">
            {text.length}/{TEXT_MAX}
          </p>
          <FieldError id={`${id}-text-error`}>{textError}</FieldError>
        </Field>

        <Field data-invalid={hrefError ? true : undefined}>
          <FieldLabel htmlFor={`${id}-href`}>
            Link <span className="font-normal text-muted-foreground">(optional)</span>
          </FieldLabel>
          <Input
            id={`${id}-href`}
            name="href"
            value={href}
            onChange={(event) => setHref(event.target.value)}
            maxLength={300}
            placeholder="/meetings"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={hrefError ? true : undefined}
            aria-describedby={`${id}-href-help${hrefError ? ` ${id}-href-error` : ""}`}
            className="h-10 bg-card font-mono text-sm"
          />
          <FieldDescription id={`${id}-href-help`}>A page inside Civic Voices, starting with “/”. Adds a “Details” link.</FieldDescription>
          <FieldError id={`${id}-href-error`}>{hrefError}</FieldError>
        </Field>

        <fieldset className="grid gap-2.5">
          <legend className="mb-2.5 text-sm font-medium">Style</legend>
          <RadioGroup value={tone} onValueChange={(value) => setTone(value as Announcement["tone"])} className="grid gap-2 sm:grid-cols-3">
            {TONES.map((option) => (
              <Label
                key={option.value}
                htmlFor={`${id}-${option.value}`}
                className={cn(
                  "flex cursor-pointer items-start gap-2.5 rounded-lg border border-border bg-card px-3 py-2.5 font-normal transition-colors",
                  "hover:bg-muted/60 has-data-checked:border-primary/40 has-data-checked:bg-primary/6",
                )}
              >
                <RadioGroupItem id={`${id}-${option.value}`} value={option.value} className="mt-0.5" />
                <span className="grid gap-0.5">
                  <span className="text-sm font-semibold">{option.label}</span>
                  <span className="text-xs text-muted-foreground">{option.hint}</span>
                </span>
              </Label>
            ))}
          </RadioGroup>
        </fieldset>

        <FormMessage result={state && !textError && !hrefError ? state : null} />

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={pending || isSaved || !text.trim()} aria-busy={pending || undefined}>
            {pending ? <Spinner aria-hidden data-icon="inline-start" /> : <Megaphone aria-hidden data-icon="inline-start" />}
            {current ? "Update banner" : "Show banner"}
          </Button>
          {current && (
            <ConfirmDialog
              title="Take the banner down?"
              description="It disappears from every members page right away."
              confirmLabel="Take it down"
              destructive
              onConfirm={() => clearAnnouncementAction()}
              trigger={
                <Button type="button" variant="ghost" className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
                  <Trash2 aria-hidden data-icon="inline-start" />
                  Take it down
                </Button>
              }
            />
          )}
        </div>
      </form>

      <div className="grid content-start gap-2.5">
        <p className="flex items-center justify-between text-sm font-medium">
          Preview
          <span
            className={cn(
              "inline-flex h-6 items-center gap-1.5 rounded-full px-2 text-xs font-semibold ring-1 ring-inset",
              isLive ? "bg-leaf-soft text-leaf-ink ring-leaf/30" : "bg-muted text-muted-foreground ring-foreground/10",
            )}
          >
            <span aria-hidden className={cn("size-1.5 rounded-full", isLive ? "bg-leaf" : "bg-muted-foreground/50")} />
            {isLive ? "Live now" : isSaved ? (hidden === "waiting" ? "Not showing yet" : "Not showing anymore") : current ? "Unsaved changes" : "Not shown"}
          </span>
        </p>
        <div inert className="overflow-hidden rounded-xl bg-background shadow-xs ring-1 ring-foreground/10">
          <div className="flex h-9 items-center gap-1.5 border-b border-border/70 px-3">
            <span className="size-2 rounded-full bg-coral/60" />
            <span className="size-2 rounded-full bg-sun/70" />
            <span className="size-2 rounded-full bg-leaf/60" />
            <span className="ml-2 h-4 w-28 rounded bg-muted" />
          </div>
          <div className="[&_[role=region]]:px-3">
            <AnnouncementBanner announcement={preview} />
          </div>
          <div className="grid gap-2 p-4">
            <span className="h-4 w-2/5 rounded bg-muted" />
            <span className="h-3 w-4/5 rounded bg-muted/70" />
            <span className="h-3 w-3/5 rounded bg-muted/70" />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">Members see this at the top of every page in the members area.</p>
      </div>
    </div>
  );
}
