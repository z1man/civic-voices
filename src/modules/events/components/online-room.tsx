import { ExternalLink, Video } from "lucide-react";
import { RefreshAt } from "@/components/shared/refresh-at";
import { Button } from "@/components/ui/button";
import { formatClub } from "@/lib/time";
import { urlHost } from "@/lib/text";
import { Countdown } from "@/modules/meetings/components/countdown";
import { ROOM_OPENS_MINUTES } from "../constants";
import type { RoomAccess } from "../queries";

/**
 * The online room. Its address is only in `room` while it's open for someone with a spot (the server decides), so
 * before that the card says when it will appear and refreshes itself at that moment.
 */
export function OnlineRoom({ room, serverNow, endsAt }: { room: RoomAccess; serverNow: number; endsAt: Date }) {
  if (room.state === "none" || room.state === "over") return null;
  return (
    <section aria-labelledby="online-room-title" className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
      <h2 id="online-room-title" className="flex items-center gap-2 font-display text-lg font-semibold">
        <Video aria-hidden className="size-5 text-sky-ink" />
        Online room
      </h2>
      {room.state === "open" ? (
        <>
          <p className="mt-1.5 text-sm text-muted-foreground">The room is open. Please join with your first name.</p>
          <Button asChild size="lg" className="mt-4 h-11 w-full">
            <a href={room.url} target="_blank" rel="noopener noreferrer">
              Join online
              <ExternalLink aria-hidden data-icon="inline-end" />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </Button>
          <p className="mt-2 text-center text-xs text-muted-foreground">Opens {urlHost(room.url)} in a new tab</p>
          <RefreshAt at={endsAt.toISOString()} />
        </>
      ) : room.state === "soon" ? (
        <>
          <p className="mt-1.5 text-sm text-muted-foreground">
            The link appears here at {formatClub(room.opensAt, "h:mm a")} on the day, {ROOM_OPENS_MINUTES} minutes before the start.
          </p>
          <p className="mt-3 text-sm font-medium">
            Opens in <Countdown to={room.opensAt.toISOString()} serverNow={serverNow} endedText="a moment" />
          </p>
          <RefreshAt at={room.opensAt.toISOString()} />
        </>
      ) : (
        <p className="mt-1.5 text-sm text-muted-foreground">
          People with a spot find the link here from {ROOM_OPENS_MINUTES} minutes before the start.
        </p>
      )}
    </section>
  );
}
