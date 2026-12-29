/**
 * Meeting-schedule views for the public site in club time (America/Los_Angeles). Pure and client-safe: pages pass the
 * meetings from `./meetings` (the database, with cancellations and extra meetings), and `now` makes results deterministic.
 */
import { CLUB, listMeetingDates } from "@/config/club";
import { plannedSession, TERM_PLAN, type TermUnit } from "@/config/term-plan";
import { clubDateTime, clubDayKey, formatClub } from "@/lib/time";

export type ClubSchedule = typeof CLUB.schedule;

/** What everyone on the internet may know about a meeting. */
export type PublicMeeting = {
  /** Club-local date, e.g. "2027-01-05". */
  date: string;
  start: Date;
  end: Date;
  /** What it is about. Null for a meeting without a title of its own. */
  title: string | null;
  /** An extra meeting, outside the weekly schedule. */
  special: boolean;
  cancelled: boolean;
  /** Null when only members know the place. */
  place: string | null;
};

/** `past` ended · `live` in progress · `next` the first one still ahead · `upcoming` the rest · `cancelled`. */
export type MeetingStatus = "past" | "live" | "next" | "upcoming" | "cancelled";

export type Meeting = PublicMeeting & {
  /** 1-based number among the weekly meetings that take place, as members see it. Null when it's cancelled or an extra one. */
  number: number | null;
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
  /** Meetings that take place, extra ones included. */
  total: number;
  /** Weekly meetings that take place. */
  weekly: number;
  /** Meetings that have ended. */
  completed: number;
};

/** The term as planned in the config: for pages that can't read the database. */
export function plannedMeetings(schedule: ClubSchedule = CLUB.schedule): PublicMeeting[] {
  return listMeetingDates(schedule).map((date) => ({
    date,
    start: clubDateTime(date, schedule.startTime),
    end: clubDateTime(date, schedule.endTime),
    title: plannedSession(date)?.title ?? null,
    special: false,
    cancelled: false,
    place: schedule.location,
  }));
}

export type PlannedUnit = Omit<TermUnit, "sessions"> & {
  /** "January 5 – 26" · "February 9 – March 2" */
  dates: string;
  /** `summary` is null when staff gave the meeting another title: the plan's description may no longer fit. */
  sessions: { meeting: Meeting; title: string; summary: string | null; guest: boolean }[];
};

/** The term plan, matched with the meetings as they are now. Leaves out meetings that no longer exist. */
export function termUnits(schedule: MeetingSchedule, plan: readonly TermUnit[] = TERM_PLAN): PlannedUnit[] {
  const byDate = new Map(schedule.meetings.map((meeting) => [meeting.date, meeting]));
  return plan.flatMap(({ sessions: planned, ...unit }) => {
    const sessions = planned.flatMap(({ date, title, summary, guest }) => {
      const meeting = byDate.get(date);
      if (!meeting) return [];
      const changed = meeting.title !== null && meeting.title !== title;
      return [{ meeting, title: meeting.title ?? title, summary: changed ? null : summary, guest: !!guest && !changed }];
    });
    const first = sessions.at(0)?.meeting.start;
    const last = sessions.at(-1)?.meeting.start;
    if (!first || !last) return [];
    const sameMonth = formatClub(first, "yyyy-MM") === formatClub(last, "yyyy-MM");
    const dates =
      sessions.length === 1 ? formatClub(first, "MMMM d") : `${formatClub(first, "MMMM d")} – ${formatClub(last, sameMonth ? "d" : "MMMM d")}`;
    return [{ ...unit, dates, sessions }];
  });
}

/** Every meeting (in date order) with its status relative to `now`, plus a by-month grouping. */
export function getMeetingSchedule(now: Date = new Date(), list: readonly PublicMeeting[] = plannedMeetings()): MeetingSchedule {
  const nowMs = now.getTime();
  let foundNext = false;
  let weekly = 0;
  const meetings: Meeting[] = list.map((meeting) => {
    if (meeting.cancelled) return { ...meeting, number: null, status: "cancelled" };
    let status: MeetingStatus = "upcoming";
    if (meeting.end.getTime() <= nowMs) {
      status = "past";
    } else if (!foundNext) {
      status = meeting.start.getTime() <= nowMs ? "live" : "next";
      foundNext = true;
    }
    return { ...meeting, number: meeting.special ? null : ++weekly, status };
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
    total: meetings.filter((m) => !m.cancelled).length,
    weekly,
    completed: meetings.filter((m) => m.status === "past").length,
  };
}

export type NextMeeting = {
  meeting: Meeting;
  /** First weekly meeting of the term. */
  isFirst: boolean;
  /** Nothing comes after it. */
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
export function getNextMeeting(now: Date = new Date(), list: readonly PublicMeeting[] = plannedMeetings()): NextMeeting | null {
  const { meetings, next } = getMeetingSchedule(now, list);
  if (!next) return null;
  const daysAway = dayIndex(next.date) - dayIndex(clubDayKey(now));
  const label =
    next.status === "live" ? "Happening now" : daysAway <= 0 ? "Today" : daysAway === 1 ? "Tomorrow" : `In ${daysAway} days`;
  return {
    meeting: next,
    isFirst: next.number === 1,
    isLast: next === meetings.findLast((meeting) => !meeting.cancelled),
    daysAway,
    label,
  };
}

/** The days off in a sentence, e.g. "February 2, February 16, and April 13". Empty when there are none. */
export function daysOffLabel(schedule: ClubSchedule = CLUB.schedule): string {
  const days = [...schedule.excludedDates].sort().map((date) => formatClub(clubDateTime(date, schedule.startTime), "MMMM d"));
  return new Intl.ListFormat("en-US").format(days);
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
