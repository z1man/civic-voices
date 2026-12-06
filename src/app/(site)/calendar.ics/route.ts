import { buildCalendarFeed } from "@/modules/meetings/calendar";
import { isDateKey } from "@/modules/meetings/service";

// Built from the database on each request (so cancellations show up quickly), never prerendered at build time
export const dynamic = "force-dynamic";

/**
 * Public iCalendar feed of club meetings (`/calendar.ics`), or one meeting with `?date=YYYY-MM-DD`
 * ("Add to calendar"). Titles, times, special meetings and cancellations only — no agendas, minutes,
 * reasons or member details. Falls back to `CLUB.schedule` when the database is unavailable.
 */
export async function GET(request: Request): Promise<Response> {
  const raw = new URL(request.url).searchParams.get("date");
  const date = raw && isDateKey(raw) ? raw : null;
  if (raw !== null && !date) return new Response("No meeting on that date.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });

  const feed = await buildCalendarFeed({ date });
  if (!feed.ok) {
    return new Response(feed.message, { status: feed.status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  }
  return new Response(feed.body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${feed.filename}"`,
      "Cache-Control": "public, max-age=900",
    },
  });
}
