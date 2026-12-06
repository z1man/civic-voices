"use client";

import { useId, useState, useTransition } from "react";
import { Check, CircleHelp, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { setRsvpAction } from "../actions";
import { RSVP_META, RSVP_RESPONSES, type RsvpResponse } from "../constants";

const ICONS = { going: Check, maybe: CircleHelp, not_going: X } as const;

/** Selected styles (literal strings so Tailwind sees them; `default` variant underneath has no dark: overrides). */
const ACTIVE: Record<RsvpResponse, string> = {
  going: "bg-leaf-strong text-on-leaf hover:bg-leaf-strong/90",
  maybe: "bg-sun-strong text-on-sun hover:bg-sun-strong/90",
  not_going: "bg-ink-strong text-on-ink hover:bg-ink-strong/90",
};

export type RsvpButtonsProps = {
  meetingId: string;
  initialResponse: RsvpResponse | null;
  initialGoing: number;
  /** Explain why RSVPs are unavailable (guests, ended or cancelled meetings) instead of the buttons. */
  disabledReason?: string | null;
  /** Visible question above the buttons. */
  label?: string;
  size?: "default" | "lg";
  className?: string;
};

function goingText(going: number, mine: RsvpResponse | null): string {
  if (mine === "going") {
    if (going <= 1) return "You're the first one going — nice!";
    const others = going - 1;
    return `You and ${others} other ${others === 1 ? "member is" : "members are"} going`;
  }
  if (going === 0) return "Be the first to RSVP";
  return `${going} ${going === 1 ? "member is" : "members are"} going`;
}

/**
 * Going / Maybe / Can't make it toggle (`aria-pressed` buttons). Updates optimistically and rolls back
 * with a toast if the server says no. Only the count is shared — never who is going.
 */
export function RsvpButtons({ meetingId, initialResponse, initialGoing, disabledReason, label = "Will you be there?", size = "default", className }: RsvpButtonsProps) {
  const labelId = useId();
  const [state, setState] = useState({ response: initialResponse, going: initialGoing });
  const [pendingChoice, setPendingChoice] = useState<RsvpResponse | null>(null);
  const [pending, startTransition] = useTransition();

  function choose(response: RsvpResponse) {
    if (pending || response === state.response) return;
    const previous = state;
    const going = previous.going + (response === "going" ? 1 : 0) - (previous.response === "going" ? 1 : 0);
    setState({ response, going: Math.max(0, going) });
    setPendingChoice(response);
    startTransition(async () => {
      try {
        const result = await setRsvpAction(meetingId, response);
        if (!result.ok) {
          setState(previous);
          toast.error(result.error);
          return;
        }
        setState({ response: result.data.response, going: result.data.goingCount });
        if (result.message) toast.success(result.message);
      } catch (error) {
        if (error && typeof error === "object" && "digest" in error) throw error;
        setState(previous);
        toast.error("Something went wrong. Please try again.");
      } finally {
        setPendingChoice(null);
      }
    });
  }

  return (
    <div className={cn("grid gap-2.5", className)}>
      <p id={labelId} className="text-sm font-semibold">
        {label}
      </p>
      {disabledReason ? (
        <p className="text-sm text-muted-foreground">{disabledReason}</p>
      ) : (
        <div role="group" aria-labelledby={labelId} className="flex flex-wrap gap-2">
          {RSVP_RESPONSES.map((response) => {
            const meta = RSVP_META[response];
            const Icon = ICONS[response];
            const active = state.response === response;
            return (
              <Button
                key={response}
                type="button"
                size={size}
                variant={active ? "default" : "outline"}
                aria-pressed={active}
                aria-busy={pendingChoice === response || undefined}
                onClick={() => choose(response)}
                className={cn("min-w-[6.5rem] rounded-full px-4", size === "lg" && "h-11", active && cn(ACTIVE[response], "shadow-xs"))}
              >
                {pendingChoice === response ? <Spinner aria-hidden data-icon="inline-start" /> : <Icon aria-hidden data-icon="inline-start" />}
                {meta.label}
              </Button>
            );
          })}
        </div>
      )}
      <p aria-live="polite" className="text-sm text-muted-foreground">
        {goingText(state.going, state.response)}
      </p>
    </div>
  );
}
