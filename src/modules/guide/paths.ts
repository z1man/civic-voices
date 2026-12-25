/** Where the guide explains the page someone is on. Client-safe: the shells use it, so it knows nothing about the contents. */
import type { Role } from "@/lib/auth/types";

/**
 * The most precise beginning of the address wins; `*` stands for any one part of it, such as the id of a class. A topic can name
 * one of its tasks: "students/hub#calendar".
 */
export const TOPICS: readonly (readonly [address: string, topic: string])[] = [
  ["/hub", "students/hub"],
  ["/hub/calendar", "students/hub#calendar"],
  ["/hub/achievements", "students/account#progress"],
  ["/hub/notifications", "students/hub#notifications"],
  ["/hub/settings", "students/account"],
  ["/hub/help", "students/first-steps#help"],
  ["/hub/events", "students/meetings-events#sign-up"],
  ["/hub/events/check-in", "students/meetings-events#check-in"],
  ["/hub/events/ideas", "students/meetings-events#ideas"],
  ["/announcements", "students/hub#announcements"],
  ["/search", "students/first-steps#search"],
  ["/u", "students/safety#visible"],
  ["/feedback", "students/account#feedback"],
  ["/classes", "students/classes"],
  ["/classes/join", "students/classes#join-class"],
  ["/classes/*/sessions", "students/classes#attend-session"],
  ["/classes/*/assignments", "students/classes#turn-in"],
  ["/classes/*/grades", "students/classes#read-feedback"],
  ["/learn", "students/courses"],
  ["/learn/notes", "students/courses#keep-notes"],
  ["/learn/progress", "students/courses#continue-course"],
  ["/learn/*/certificate", "students/courses#certificate"],
  ["/practice", "students/practice"],
  ["/practice/daily", "students/practice#daily-challenge"],
  ["/practice/history", "students/practice#look-back"],
  ["/live", "students/practice#live-quiz"],
  ["/live/host", "leaders/live-quiz"],
  ["/speech", "students/speech"],
  ["/speech/topics", "students/speech#draw-topic"],
  ["/speech/timer", "students/speech#time-speech"],
  ["/speech/log", "students/speech#log-speech"],
  ["/speech/log/*", "students/speech#ask-feedback"],
  ["/speech/log/new", "students/speech#log-speech"],
  ["/speech/feedback", "students/speech#give-feedback"],
  ["/writing", "students/writing"],
  ["/writing/review", "students/writing#give-feedback"],
  ["/forum", "students/discussions"],
  ["/forum/t", "students/discussions#reply"],
  ["/qa", "students/discussions#ask-question"],
  ["/qa/*", "students/discussions#answer"],
  ["/qa/ask", "students/discussions#ask-question"],
  ["/resources", "students/resources"],
  ["/resources/new", "students/resources#share"],
  ["/resources/saved", "students/resources#save"],
  ["/resources/shared", "students/resources#share"],
  ["/studio", "students/blog"],
  ["/meetings", "students/meetings-events"],
  ["/meetings/check-in", "students/meetings-events#check-in"],
  ["/volunteer", "students/volunteering"],
  ["/volunteer/hours", "students/volunteering#log-hours"],
  ["/volunteer/summary", "students/volunteering#print-record"],
  ["/admin", "leaders/console"],
  ["/admin/announcements", "leaders/announcements"],
  ["/admin/classes", "leaders/classes"],
  ["/admin/classes/*/people", "leaders/classes#invite-students"],
  ["/admin/classes/*/sessions", "leaders/classes#add-sessions"],
  ["/admin/classes/*/sessions/*", "leaders/classes#take-attendance"],
  ["/admin/classes/*/materials", "leaders/classes#add-materials"],
  ["/admin/classes/*/settings", "leaders/classes#end-class"],
  ["/admin/classes/*/assignments", "leaders/assignments"],
  ["/admin/classes/*/assignments/*/grade", "leaders/assignments#grade-work"],
  ["/admin/classes/*/gradebook", "leaders/assignments#gradebook"],
  ["/admin/courses", "leaders/courses"],
  ["/admin/courses/*/lessons", "leaders/courses#lesson"],
  ["/admin/quizzes", "leaders/courses#quiz"],
  ["/admin/moderation", "leaders/moderation"],
  ["/admin/reports", "leaders/moderation#report"],
  ["/admin/blog", "leaders/blog"],
  ["/admin/resources", "leaders/library"],
  ["/admin/resources/new", "leaders/library#add"],
  ["/admin/resources/collections", "leaders/library#collection"],
  ["/admin/meetings", "leaders/meetings"],
  ["/admin/events", "leaders/events"],
  ["/admin/events/ideas", "leaders/events#ideas"],
  ["/admin/events/*/helpers", "leaders/events#helpers"],
  ["/admin/events/*/check-in", "leaders/events#check-in"],
  ["/admin/events/*/recap", "leaders/events#recap"],
  ["/admin/insights", "advisor/oversight#insights"],
  ["/admin/feedback", "advisor/oversight#feedback"],
  ["/admin/feedback/updates", "advisor/oversight#updates"],
  ["/admin/volunteer", "advisor/oversight#hours"],
  ["/admin/volunteer/opportunities", "advisor/oversight#opportunities"],
  ["/admin/audit", "advisor/oversight#audit"],
  ["/admin/users", "advisor/people"],
  ["/admin/invites", "advisor/people#invite"],
  ["/admin/settings", "advisor/settings"],
];

/** How well an address fits: 0 for not at all. More parts are better, and a word is better than `*`. */
function fit(address: string, pathname: string): number {
  const parts = pathname.split("/");
  const wanted = address.split("/");
  if (wanted.length > parts.length || !wanted.every((part, index) => part === "*" || part === parts[index])) return 0;
  return wanted.reduce((sum, part) => sum + (part === "*" ? 2 : 3), 0);
}

/** "students/classes" for a page of a class, or null when the guide has nothing for it. */
export function topicFor(pathname: string, role: Role): string | null {
  // The overview has something for both, and a quiz room looks different for the one who runs it.
  if (pathname === "/admin" && role === "admin") return "advisor/oversight#overview";
  if (/^\/live\/[^/]+$/.test(pathname) && (role === "leader" || role === "admin")) return "leaders/live-quiz";
  let best: { topic: string; fit: number } | null = null;
  for (const [address, topic] of TOPICS) {
    const how = fit(address, pathname);
    if (how > (best?.fit ?? 0)) best = { topic, fit: how };
  }
  // Guests have a topic of their own.
  return best && role === "guest" ? "visitors/guest-account" : (best?.topic ?? null);
}
