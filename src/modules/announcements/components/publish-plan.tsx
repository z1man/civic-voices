import { Bell, BellOff, ClipboardCheck, Clock3, Pin, TimerOff, type LucideIcon } from "lucide-react";
import { Emoji } from "@/components/shared/emoji";
import { cn } from "@/lib/utils";
import { CATEGORY_META, type AnnouncementAudience, type AnnouncementCategory } from "../constants";
import type { PlanLine } from "../service";
import { AUDIENCE_ICONS } from "./badges";

const ICONS: Record<Exclude<PlanLine["kind"], "audience">, LucideIcon> = {
  time: Clock3,
  notify: Bell,
  expiry: TimerOff,
  pin: Pin,
  ack: ClipboardCheck,
};

function iconFor(line: PlanLine, audience: AnnouncementAudience): LucideIcon {
  if (line.kind === "audience") return AUDIENCE_ICONS[audience];
  return line.kind === "notify" && !line.text.includes("will get") ? BellOff : ICONS[line.kind];
}

/** What publishing does, line by line. Going public stands out: it can't be fully taken back. */
export function PublishPlan({ lines, audience, className }: { lines: readonly PlanLine[]; audience: AnnouncementAudience; className?: string }) {
  return (
    <ul className={cn("grid gap-3 text-sm", className)}>
      {lines.map((line) => {
        const Icon = iconFor(line, audience);
        const loud = line.kind === "audience" && audience === "public";
        return (
          <li key={line.kind} className="flex items-start gap-3">
            <span
              aria-hidden
              className={cn("grid size-7 shrink-0 place-items-center rounded-lg", loud ? "bg-coral-strong text-on-coral" : "bg-muted text-muted-foreground")}
            >
              <Icon className="size-4" />
            </span>
            <span className="min-w-0 pt-1 leading-snug">
              <span className={loud ? "font-semibold" : "font-medium"}>{line.text}</span>
              {line.detail && <span className="mt-0.5 block text-xs text-muted-foreground">{line.detail}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** The notice people get in their bell menu, as it will look there. */
export function NotificationPreview({ title, body, category }: { title: string; body: string; category: AnnouncementCategory }) {
  return (
    <div className="flex items-start gap-3 rounded-xl bg-popover p-3 shadow-sm ring-1 ring-foreground/10">
      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-sun-soft">
        <Emoji name={CATEGORY_META[category].emoji} size={22} decorative />
      </span>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-sm leading-snug font-semibold break-words">{title || "Your title"}</p>
        {body && <p className="mt-0.5 line-clamp-2 text-xs break-words text-muted-foreground">{body}</p>}
        <p className="mt-0.5 text-[0.6875rem] text-muted-foreground">just now</p>
      </div>
      <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-coral" />
    </div>
  );
}
