import "server-only";
import { CLUB } from "@/config/club";

/**
 * Where the club usually meets, for people who are signed in: the school plus the room from `CLUB_MEETING_ROOM`. The room is a
 * setting of the server and not in the code, because the repository is public and says when students are there.
 */
export function usualPlace(): string {
  const room = process.env.CLUB_MEETING_ROOM?.trim();
  return room ? `${CLUB.schedule.location}, ${room}` : CLUB.schedule.location;
}

/**
 * The place of a meeting for people who are signed in. The database only knows the school, so what visitors see can't contain the
 * room, and a new room reaches every meeting. Never use it for public pages or the calendar feed.
 */
export function placeForMembers(location: string): string {
  return location.trim() === CLUB.schedule.location ? usualPlace() : location;
}
