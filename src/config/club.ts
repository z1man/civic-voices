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
  description:
    "Civic Voices helps students build confidence in writing, public speaking, and community engagement. Through workshops featuring guests from the AWS technical writing team, speeches, and group discussions, members can learn to better express their ideas and consider different perspectives. Members will also explore volunteering opportunities in Bellevue city through connections with former mayor of Bellevue Conrad Lee. The club provides a supportive space for students to strengthen communication skills, explore the issues that matter to them, and use their voices to make a positive impact in our community.",
  pillars: [
    { id: "write", label: "Write", summary: "Shape ideas into clear, persuasive writing." },
    { id: "speak", label: "Speak", summary: "Build confidence presenting and speaking up." },
    { id: "engage", label: "Engage", summary: "Explore issues and serve our Bellevue community." },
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
    /** YYYY-MM-DD dates without a meeting (school holidays). Confirm with the advisor. */
    excludedDates: [] as string[],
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
