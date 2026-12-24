"use client";

import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { LockKeyhole } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { CLUB } from "@/config/club";
import { cn } from "@/lib/utils";
import {
  ANNOUNCEMENT_AUDIENCES,
  ANNOUNCEMENT_CATEGORIES,
  AUDIENCE_META,
  CATEGORY_META,
  type AnnouncementAudience,
  type AnnouncementCategory,
} from "../../constants";
import { AUDIENCE_ICONS } from "../badges";

/** A titled card in the editor. */
export function EditorCard({ id, title, description, children }: { id: string; title: string; description?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-6">
      <h2 id={id} className="font-display text-lg font-semibold tracking-tight">
        {title}
      </h2>
      {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      <div className="mt-4 grid gap-5">{children}</div>
    </section>
  );
}

export function FieldProblem({ id, children }: { id: string; children?: string }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="text-sm font-medium text-destructive">
      {children}
    </p>
  );
}

const CHOICE =
  "flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-card p-3.5 font-normal transition-colors hover:bg-muted/60 has-data-checked:border-primary/50 has-data-checked:bg-primary/6 has-disabled:cursor-not-allowed has-disabled:bg-muted/40 has-disabled:hover:bg-muted/40";

/** Who can see it: three cards, widest audience first. Public is locked for everyone but the advisor. */
export function AudiencePicker({
  id,
  value,
  onChange,
  canPublishPublic,
}: {
  id: string;
  value: AnnouncementAudience;
  onChange: (audience: AnnouncementAudience) => void;
  canPublishPublic: boolean;
}) {
  return (
    <RadioGroup value={value} onValueChange={(next) => onChange(next as AnnouncementAudience)} aria-label="Who can see it" className="grid gap-2">
      {ANNOUNCEMENT_AUDIENCES.map((audience) => {
        const locked = audience === "public" && !canPublishPublic;
        const Icon = locked ? LockKeyhole : AUDIENCE_ICONS[audience];
        const name = `${id}-${audience}`;
        return (
          <Label key={audience} htmlFor={name} className={CHOICE}>
            <RadioGroupItem id={name} value={audience} disabled={locked} aria-labelledby={`${name}-label`} aria-describedby={`${name}-hint`} className="mt-0.5" />
            <span className="grid min-w-0 flex-1 gap-1 leading-snug">
              <span id={`${name}-label`} className={cn("text-sm font-semibold", locked && "text-muted-foreground")}>
                {AUDIENCE_META[audience].label}
              </span>
              <span id={`${name}-hint`} className="text-sm text-muted-foreground">
                {locked
                  ? `Public news speaks for the whole club, so only ${CLUB.advisor.name} can post it. Save this for Members, then ask ${CLUB.advisor.name} to make it public.`
                  : `${AUDIENCE_META[audience].visible}. ${AUDIENCE_META[audience].hint}`}
              </span>
            </span>
            <Icon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
          </Label>
        );
      })}
    </RadioGroup>
  );
}

/** Category chips (arrow keys move between them). The hint explains the current one. */
export function CategoryPicker({ id, value, onChange }: { id: string; value: AnnouncementCategory; onChange: (category: AnnouncementCategory) => void }) {
  return (
    <div className="grid gap-2">
      <p id={`${id}-category`} className="text-sm font-semibold">
        Category
      </p>
      <RadioGroupPrimitive.Root
        value={value}
        onValueChange={(next) => onChange(next as AnnouncementCategory)}
        orientation="horizontal"
        aria-labelledby={`${id}-category`}
        aria-describedby={`${id}-category-hint`}
        className="flex flex-wrap gap-2"
      >
        {ANNOUNCEMENT_CATEGORIES.map((category) => (
          <RadioGroupPrimitive.Item
            key={category}
            value={category}
            className={cn(
              "inline-flex h-10 items-center gap-2 rounded-full bg-card px-3.5 text-sm font-medium text-muted-foreground ring-1 ring-foreground/12 transition-colors outline-none",
              "hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
              "data-[state=checked]:bg-primary/8 data-[state=checked]:text-foreground data-[state=checked]:ring-2 data-[state=checked]:ring-primary/60",
            )}
          >
            <Emoji name={CATEGORY_META[category].emoji} size={20} decorative />
            {CATEGORY_META[category].label}
          </RadioGroupPrimitive.Item>
        ))}
      </RadioGroupPrimitive.Root>
      <p id={`${id}-category-hint`} className="text-xs text-muted-foreground">
        {CATEGORY_META[value].hint}.
      </p>
    </div>
  );
}

export type Timing = "now" | "later";

export function TimingPicker({ id, value, onChange }: { id: string; value: Timing; onChange: (timing: Timing) => void }) {
  const options: { value: Timing; label: string; hint: string }[] = [
    { value: "now", label: "Right away", hint: "It goes live when you select Publish now." },
    { value: "later", label: "At a set time", hint: "It goes live by itself, and the notification goes out then." },
  ];
  return (
    <RadioGroup value={value} onValueChange={(next) => onChange(next as Timing)} aria-label="When it goes live" className="grid gap-2 sm:grid-cols-2">
      {options.map((option) => {
        const name = `${id}-${option.value}`;
        return (
          <Label key={option.value} htmlFor={name} className={CHOICE}>
            <RadioGroupItem id={name} value={option.value} aria-labelledby={`${name}-label`} aria-describedby={`${name}-hint`} className="mt-0.5" />
            <span className="grid gap-1 leading-snug">
              <span id={`${name}-label`} className="text-sm font-semibold">
                {option.label}
              </span>
              <span id={`${name}-hint`} className="text-sm text-muted-foreground">
                {option.hint}
              </span>
            </span>
          </Label>
        );
      })}
    </RadioGroup>
  );
}

/** A switch with its explanation; the whole row toggles it. */
export function SwitchRow({
  id,
  label,
  hint,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <Label htmlFor={id} className="flex cursor-pointer items-start justify-between gap-4 font-normal">
      <span className="grid gap-1 leading-snug">
        <span id={`${id}-label`} className="text-sm font-semibold">
          {label}
        </span>
        <span id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </span>
      </span>
      <Switch id={id} checked={checked} onCheckedChange={onChange} aria-labelledby={`${id}-label`} aria-describedby={`${id}-hint`} className="mt-0.5" />
    </Label>
  );
}
