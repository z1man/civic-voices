import "server-only";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { plannedSession } from "@/config/term-plan";
import { DEFAULT_MEETING_TITLE, MEETING_LIMITS } from "./constants";

export const AGENDA_DIR = join("content", "meetings");

export type MeetingPlan = { title: string; agenda: string };

/** The planned title of a meeting and the agenda from `content/meetings/<date>.md` (empty when there is none). */
export function loadMeetingPlan(date: string): MeetingPlan {
  const file = join(process.cwd(), AGENDA_DIR, `${date}.md`);
  const agenda = existsSync(file) ? readFileSync(file, "utf8").replace(/\r\n/g, "\n").trim() : "";
  if (agenda.length > MEETING_LIMITS.agenda) throw new Error(`${AGENDA_DIR}/${date}.md is too long.`);
  return { title: plannedSession(date)?.title ?? DEFAULT_MEETING_TITLE, agenda };
}
