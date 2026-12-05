/**
 * Meeting-schedule views for the public site, computed from `CLUB.schedule` (src/config/club.ts) in club
 * time (America/Los_Angeles). Pure and client-safe — pass `now` to make results deterministic.
 */
import { CLUB, listMeetingDates } from "@/config/club";
import { clubDateTime, clubDayKey, formatClub } from "@/lib/time";

export type ClubSchedule = typeof CLUB.schedule;

/** `past` ended · `live` in progress · `next` the first one still ahead · `upcoming` the rest. */
export type MeetingStatus = "past" | "live" | "next" | "upcoming";

export type Meeting = {
  /** 1-based number of the meeting within the term. */
  number: number;
  /** Club-local date, e.g. "2027-01-05". */
  date: string;
  start: Date;
  end: Date;
  status: MeetingStatus;
};

export type MeetingMonth = {
  /** "2027-01" */
  key: string;
  /** "January" */
  label: string;
  meetings: Meeting[];
};

export type MeetingSchedule = {
  meetings: Meeting[];
  months: MeetingMonth[];
  /** The meeting in progress, or the next one; null once the term is over. */
  next: Meeting | null;
  total: number;
  /** Meetings that have ended. */
  completed: number;
};

/** Every meeting of the term with its status relative to `now`, plus a by-month grouping. */
export function getMeetingSchedule(now: Date = new Date(), schedule: ClubSchedule = CLUB.schedule): MeetingSchedule {
  const nowMs = now.getTime();
  let foundNext = false;
  const meetings: Meeting[] = listMeetingDates(schedule).map((date, index) => {
    const start = clubDateTime(date, schedule.startTime);
    const end = clubDateTime(date, schedule.endTime);
    let status: MeetingStatus = "upcoming";
    if (end.getTime() <= nowMs) {
      status = "past";
    } else if (!foundNext) {
      status = start.getTime() <= nowMs ? "live" : "next";
      foundNext = true;
    }
    return { number: index + 1, date, start, end, status };
  });

  const months: MeetingMonth[] = [];
  for (const meeting of meetings) {
    const key = meeting.date.slice(0, 7);
    let month = months.at(-1);
    if (month?.key !== key) {
      month = { key, label: formatClub(meeting.start, "MMMM"), meetings: [] };
      months.push(month);
    }
    month.meetings.push(meeting);
  }

  return {
    meetings,
    months,
    next: meetings.find((m) => m.status === "live" || m.status === "next") ?? null,
    total: meetings.length,
    completed: meetings.filter((m) => m.status === "past").length,
  };
}

export type NextMeeting = {
  meeting: Meeting;
  /** First meeting of the term (the term hasn't started yet). */
  isFirst: boolean;
  /** Last meeting of the term. */
  isLast: boolean;
  /** Club calendar days from today (0 = today). */
  daysAway: number;
  /** "Happening now", "Today", "Tomorrow", or "In 12 days". */
  label: string;
};

function dayIndex(dayKey: string): number {
  const [y, m, d] = dayKey.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

/** The meeting in progress or the next one, with a friendly relative label. Null after the term. */
export function getNextMeeting(now: Date = new Date(), schedule: ClubSchedule = CLUB.schedule): NextMeeting | null {
  const { meetings, next } = getMeetingSchedule(now, schedule);
  if (!next) return null;
  const daysAway = dayIndex(next.date) - dayIndex(clubDayKey(now));
  const label =
    next.status === "live" ? "Happening now" : daysAway <= 0 ? "Today" : daysAway === 1 ? "Tomorrow" : `In ${daysAway} days`;
  return {
    meeting: next,
    isFirst: next.number === 1,
    isLast: next.number === meetings.length,
    daysAway,
    label,
  };
}

/** Length of one meeting in minutes (60 for 4:20–5:20 PM). */
export function meetingMinutes(schedule: ClubSchedule = CLUB.schedule): number {
  const [sh, sm] = schedule.startTime.split(":").map(Number);
  const [eh, em] = schedule.endTime.split(":").map(Number);
  return eh * 60 + em - (sh * 60 + sm);
}

/** Readable dates for meetings, e.g. "Tue, Jan 5" / "Tuesday, January 5" / "Tuesday, January 5, 2027". */
export function formatMeetingDate(meeting: Pick<Meeting, "start">, style: "short" | "long" | "full" = "short"): string {
  const pattern = style === "short" ? "EEE, MMM d" : style === "long" ? "EEEE, MMMM d" : "EEEE, MMMM d, yyyy";
  return formatClub(meeting.start, pattern);
}

/** Term range from the config, e.g. "January 5 – May 25, 2027". */
export function termRangeLabel(schedule: ClubSchedule = CLUB.schedule): string {
  const first = clubDateTime(schedule.firstDate, schedule.startTime);
  const last = clubDateTime(schedule.lastDate, schedule.startTime);
  const sameYear = schedule.firstDate.slice(0, 4) === schedule.lastDate.slice(0, 4);
  return sameYear
    ? `${formatClub(first, "MMMM d")} – ${formatClub(last, "MMMM d, yyyy")}`
    : `${formatClub(first, "MMMM d, yyyy")} – ${formatClub(last, "MMMM d, yyyy")}`;
}

/** Name of the term from the config, e.g. "Spring 2027". */
export function termName(schedule: ClubSchedule = CLUB.schedule): string {
  return schedule.termLabel.split("·")[0].trim();
}

/** Excluded (no-meeting) dates in the term, formatted for display, e.g. "Tuesday, March 23". */
export function excludedMeetingDates(schedule: ClubSchedule = CLUB.schedule): { date: string; label: string }[] {
  return [...schedule.excludedDates]
    .sort()
    .map((date) => ({ date, label: formatClub(clubDateTime(date, schedule.startTime), "EEEE, MMMM d") }));
}
