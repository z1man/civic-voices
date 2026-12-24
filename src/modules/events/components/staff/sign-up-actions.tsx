"use client";

import { ArrowUpFromLine, UserMinus } from "lucide-react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { useServerAction } from "@/hooks/use-server-action";
import { plural } from "@/lib/text";
import { giveSpotAction, removeSignUpAction } from "../../actions";
import { BusyButton } from "./form";

/** Moves one person off the waitlist. When the event is full, this adds a spot for them, and says so first. */
export function GiveSpot({ eventId, registrationId, name, capacity, full }: { eventId: string; registrationId: string; name: string; capacity: number | null; full: boolean }) {
  const { pending, run } = useServerAction();
  if (!full || capacity === null) {
    return (
      <BusyButton
        type="button"
        size="sm"
        variant="outline"
        busy={pending}
        aria-label={`Give a spot to ${name}`}
        onClick={() => run(() => giveSpotAction(eventId, registrationId, false))}
      >
        {!pending && <ArrowUpFromLine aria-hidden data-icon="inline-start" />}
        Give a spot
      </BusyButton>
    );
  }
  return (
    <ConfirmDialog
      title={`Add a spot for ${name}?`}
      description={`${capacity === 1 ? "The only spot is" : `All ${plural(capacity, "spot")} are`} taken. This raises the limit to ${capacity + 1} for ${name}, who gets a notification.`}
      confirmLabel="Add a spot"
      onConfirm={() => giveSpotAction(eventId, registrationId, true)}
      trigger={
        <Button type="button" size="sm" variant="outline" aria-label={`Give a spot to ${name}`}>
          <ArrowUpFromLine aria-hidden data-icon="inline-start" />
          Give a spot
        </Button>
      }
    />
  );
}

export function RemoveSignUp({
  eventId,
  registrationId,
  name,
  hasSpot,
  waiting,
  helping,
}: {
  eventId: string;
  registrationId: string;
  name: string;
  hasSpot: boolean;
  waiting: number;
  helping: boolean;
}) {
  return (
    <ConfirmDialog
      destructive
      title={`Take ${name} off the ${hasSpot ? "list" : "waitlist"}?`}
      description={[
        `${name} gets a notification.`,
        hasSpot && waiting > 0 ? "The first person on the waitlist gets the spot right away." : "",
        helping ? "Their helper role opens up again." : "",
      ]
        .filter(Boolean)
        .join(" ")}
      confirmLabel="Remove"
      onConfirm={() => removeSignUpAction(eventId, registrationId)}
      trigger={
        <Button type="button" size="sm" variant="ghost" className="text-muted-foreground hover:text-destructive" aria-label={`Remove ${name}`}>
          <UserMinus aria-hidden data-icon="inline-start" />
          Remove
        </Button>
      }
    />
  );
}
