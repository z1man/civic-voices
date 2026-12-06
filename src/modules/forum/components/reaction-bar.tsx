"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Emoji } from "@/components/shared/emoji";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { setReactionAction } from "../actions";
import { REACTIONS, type ReactionKey, type ReactionTarget } from "../constants";

type ReactionSnapshot = { counts: Record<ReactionKey, number>; mine: ReactionKey[] };

export type ReactionBarProps = ReactionSnapshot & {
  targetType: ReactionTarget;
  targetId: string;
  /** The viewer may react (`content.post` and a published post). Otherwise counts are shown read-only. */
  interactive: boolean;
  /** What the reactions belong to, e.g. "this reply" (accessible names). */
  noun: string;
  className?: string;
};

const signature = ({ counts, mine }: ReactionSnapshot) =>
  `${REACTIONS.map((reaction) => counts[reaction.key] ?? 0).join(",")}|${[...mine].sort().join(",")}`;

const reactionsLabel = (count: number) => `${count} ${count === 1 ? "reaction" : "reactions"}`;

/**
 * The four forum reactions as toggle buttons (`aria-pressed`), updated optimistically. Server
 * refreshes re-sync the counts without remounting, so keyboard focus stays on the pressed button.
 */
export function ReactionBar({ targetType, targetId, counts, mine, interactive, noun, className }: ReactionBarProps) {
  const [state, setState] = useState<ReactionSnapshot>({ counts, mine });
  const [synced, setSynced] = useState(() => signature({ counts, mine }));
  const [busy, setBusy] = useState<ReactionKey | null>(null);
  const [pops, setPops] = useState<Partial<Record<ReactionKey, number>>>({});
  const [announcement, setAnnouncement] = useState("");

  const serverSignature = signature({ counts, mine });
  if (serverSignature !== synced) {
    setSynced(serverSignature);
    setState({ counts, mine });
  }

  if (!interactive) {
    const shown = REACTIONS.filter((reaction) => (state.counts[reaction.key] ?? 0) > 0);
    if (shown.length === 0) return null;
    return (
      <ul aria-label={`Reactions to ${noun}`} className={cn("flex flex-wrap items-center gap-1.5", className)}>
        {shown.map((reaction) => (
          <li
            key={reaction.key}
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-muted/70 px-2.5 text-xs font-semibold text-muted-foreground tabular-nums"
          >
            <Emoji name={reaction.key} size={18} decorative />
            {state.counts[reaction.key]}
            <span className="sr-only"> {reaction.label}</span>
          </li>
        ))}
      </ul>
    );
  }

  async function toggle(key: ReactionKey, label: string) {
    if (busy) return;
    const active = !state.mine.includes(key);
    const previous = state;
    const optimisticCount = Math.max(0, (previous.counts[key] ?? 0) + (active ? 1 : -1));
    setState({
      counts: { ...previous.counts, [key]: optimisticCount },
      mine: active ? [...previous.mine, key] : previous.mine.filter((item) => item !== key),
    });
    if (active) setPops((current) => ({ ...current, [key]: (current[key] ?? 0) + 1 }));
    setBusy(key);
    try {
      const result = await setReactionAction({ targetType, targetId, emoji: key, active });
      if (!result.ok) {
        setState(previous);
        toast.error(result.error);
        return;
      }
      setState((current) => ({
        counts: { ...current.counts, [key]: result.data.count },
        mine: result.data.active
          ? [...current.mine.filter((item) => item !== key), key]
          : current.mine.filter((item) => item !== key),
      }));
      setAnnouncement(`${active ? "You reacted with" : "You removed"} ${label}. ${reactionsLabel(result.data.count)}.`);
    } catch {
      setState(previous);
      toast.error("That reaction didn't save. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div role="group" aria-label={`React to ${noun}`} className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {REACTIONS.map((reaction) => {
        const count = state.counts[reaction.key] ?? 0;
        const pressed = state.mine.includes(reaction.key);
        const pop = pops[reaction.key] ?? 0;
        return (
          <Tooltip key={reaction.key}>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-pressed={pressed}
                aria-label={`${reaction.label}, ${reactionsLabel(count)}`}
                aria-busy={busy === reaction.key || undefined}
                onClick={() => toggle(reaction.key, reaction.label)}
                className={cn(
                  "inline-flex h-10 min-w-12 items-center justify-center gap-1.5 rounded-full px-2.5 text-xs font-semibold tabular-nums ring-1 ring-inset transition-[background-color,color,box-shadow] duration-150 outline-none select-none sm:h-8 sm:min-w-11",
                  "focus-visible:ring-3 focus-visible:ring-ring/50",
                  pressed
                    ? "bg-teal-soft text-teal-ink ring-teal/45 hover:bg-teal/20"
                    : "bg-card text-muted-foreground ring-foreground/12 hover:bg-muted hover:text-foreground",
                  busy && busy !== reaction.key && "cursor-wait",
                )}
              >
                <span key={pop} aria-hidden className={cn("inline-flex", pop > 0 && pressed && "motion-safe:animate-pop")}>
                  <Emoji name={reaction.key} size={18} decorative />
                </span>
                {count > 0 && <span aria-hidden>{count}</span>}
              </button>
            </TooltipTrigger>
            <TooltipContent side="top">{pressed ? `${reaction.label} · tap to undo` : reaction.label}</TooltipContent>
          </Tooltip>
        );
      })}
      <span role="status" aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </div>
  );
}
