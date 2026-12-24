"use client";

import { useId, useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { tryAction } from "@/lib/actions";
import { cn } from "@/lib/utils";
import { updateSwitchAction } from "../../actions";

export type SwitchKey = "premoderation" | "leaderboardsEnabled" | "registrationOpen";

/** A site-wide on/off setting that saves immediately (optimistic, with a toast). */
export function SettingSwitch({
  settingKey,
  value,
  title,
  description,
  onLabel,
  offLabel,
  meta,
}: {
  settingKey: SwitchKey;
  value: boolean;
  title: string;
  description: string;
  onLabel: string;
  offLabel: string;
  /** e.g. "Changed 2 days ago by Ms. Liu". */
  meta?: React.ReactNode;
}) {
  const [optimistic, setOptimistic] = useOptimistic(value);
  const [pending, startTransition] = useTransition();
  const id = useId();

  function toggle(next: boolean) {
    startTransition(async () => {
      setOptimistic(next);
      const result = await tryAction(updateSwitchAction({ key: settingKey, value: next }));
      if (result.ok) toast.success(result.message ?? "Saved.");
      else toast.error(result.error);
    });
  }

  return (
    <div className="flex items-start justify-between gap-5 px-5 py-4 sm:px-6 sm:py-5">
      <div className="min-w-0 space-y-1">
        <label htmlFor={id} className="cursor-pointer text-[0.9375rem] leading-snug font-semibold">
          {title}
        </label>
        <p id={`${id}-description`} className="max-w-xl text-sm text-muted-foreground">
          {description}
        </p>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 text-xs text-muted-foreground">
          <span
            aria-live="polite"
            className={cn(
              "inline-flex h-5 items-center gap-1.5 rounded-full px-2 font-semibold ring-1 ring-inset",
              optimistic ? "bg-leaf-soft text-leaf-ink ring-leaf/30" : "bg-muted text-muted-foreground ring-foreground/10",
            )}
          >
            <span aria-hidden className={cn("size-1.5 rounded-full", optimistic ? "bg-leaf" : "bg-muted-foreground/50")} />
            {optimistic ? onLabel : offLabel}
          </span>
          {meta}
        </p>
      </div>
      <Switch
        id={id}
        checked={optimistic}
        onCheckedChange={toggle}
        disabled={pending}
        aria-describedby={`${id}-description`}
        className="mt-1 scale-125"
      />
    </div>
  );
}
