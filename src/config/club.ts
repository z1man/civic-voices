/**
 * Club facts and meeting schedule — the single source of truth for public pages,
 * meeting seeds, calendar feeds and the "next meeting" widgets. Client-safe.
 */
export const CLUB = {
  name: "Civic Voices",
  tagline: "Find your voice. Shape your community.",
  school: "BASIS Independent Bellevue",
  city: "Bellevue, WA",
  grades: { min: 6, max: 11, label: "Grades 6–11" },
  category: "Recreational",
  /** What the club practices, for sentences such as "a student club for …". */
  focus: "public speaking, critical thinking, and community engagement",
  description:
    "Civic Voices helps students build confidence in public speaking, critical thinking, and community engagement. Through debates, simulations, speeches, practical writing, and workshops featuring guests from the AWS technical writing team, members learn to express their ideas clearly and consider different perspectives. Members also explore volunteering opportunities in Bellevue through connections with former Bellevue Mayor Conrad Lee. The club provides a supportive space for students to strengthen communication skills, explore the issues that matter to them, and use their voices to make a positive impact in our community.",
  pillars: [
    { id: "speak", label: "Speak", summary: "Find the words, and say them with confidence." },
    { id: "think", label: "Think", summary: "Weigh the evidence, and see more than one side." },
    { id: "connect", label: "Connect", summary: "Learn from people who lead, build, and help." },
    { id: "serve", label: "Serve", summary: "Put your voice to work for our community." },
  ],
  advisor: { name: "Ms. Liu", title: "Advisor", email: "zxyanliu@gmail.com" },
  studentLeader: { name: "Neoson Z.", title: "Student Leader" },
  connections: [
    "Workshops featuring guests from the AWS technical writing team",
    "Volunteering connections through former Bellevue Mayor Conrad Lee",
  ],
  schedule: {
    timezone: "America/Los_Angeles",
    /** 0 = Sunday … 6 = Saturday */
    weekday: 2,
    weekdayLabel: "Tuesdays",
    startTime: "16:20",
    endTime: "17:20",
    timeLabel: "4:20–5:20 PM",
    firstDate: "2027-01-05",
    lastDate: "2027-05-25",
    termLabel: "Spring 2027 · Jan 5 – May 25",
    /** YYYY-MM-DD dates without a meeting (school calendar). What happens on the others: `./term-plan.ts`. */
    excludedDates: ["2027-02-02", "2027-02-16", "2027-04-13"] as string[],
    /** The public name of the place. The room is only for members: see `usualPlace()` in the meetings module. */
    location: "BASIS Independent Bellevue",
  },
} as const;

/** All scheduled meeting dates (YYYY-MM-DD, club local dates), excluding `excludedDates`. */
export function listMeetingDates(schedule = CLUB.schedule): string[] {
  const [y, m, d] = schedule.firstDate.split("-").map(Number);
  const [ly, lm, ld] = schedule.lastDate.split("-").map(Number);
  const last = Date.UTC(ly, lm - 1, ld);
  const excluded = new Set<string>(schedule.excludedDates);
  const dates: string[] = [];
  for (let t = Date.UTC(y, m - 1, d); t <= last; t += 7 * 24 * 60 * 60 * 1000) {
    const key = new Date(t).toISOString().slice(0, 10);
    if (!excluded.has(key)) dates.push(key);
  }
  return dates;
}
