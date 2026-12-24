import { describe, expect, it } from "vitest";
import { clubDateTime } from "@/lib/time";
import {
  canOpenCheckIn,
  codeFromParam,
  eventDay,
  eventHours,
  eventPhase,
  eventWhen,
  freeSlug,
  isRoomOpen,
  nextOccurrence,
  placeLabel,
  publishProblems,
  scheduleFields,
  scheduleInstants,
  signUpState,
  slugBase,
  splitUpcoming,
  type SignUpRules,
} from "../service";
import { createEventSchema, eventFormValues, newEventValues, updateEventSchema } from "../validation";

const at = clubDateTime;

const event = (overrides: Partial<SignUpRules> = {}): SignUpRules => ({
  status: "published",
  startsAt: at("2027-01-23", "10:00"),
  endsAt: at("2027-01-23", "12:00"),
  registrationClosesAt: at("2027-01-21", "20:00"),
  capacity: 2,
  waitlist: true,
  ...overrides,
});

describe("sign-up state", () => {
  const before = at("2027-01-20", "12:00");

  it("offers a spot, then the waitlist, then nothing", () => {
    expect(signUpState(event(), 1, before)).toBe("open");
    expect(signUpState(event(), 2, before)).toBe("waitlist");
    expect(signUpState(event({ waitlist: false }), 2, before)).toBe("full");
    expect(signUpState(event({ capacity: null }), 500, before)).toBe("open");
  });

  it("closes at the chosen time, or at the start when there is none", () => {
    expect(signUpState(event(), 0, at("2027-01-21", "19:59"))).toBe("open");
    expect(signUpState(event(), 0, at("2027-01-21", "20:00"))).toBe("closed");
    const open = event({ registrationClosesAt: null });
    expect(signUpState(open, 0, at("2027-01-23", "09:59"))).toBe("open");
    expect(signUpState(open, 0, at("2027-01-23", "10:00"))).toBe("started");
    expect(signUpState(open, 0, at("2027-01-23", "12:00"))).toBe("ended");
    expect(signUpState(event({ status: "cancelled" }), 0, before)).toBe("cancelled");
    expect(signUpState(event({ status: "draft" }), 0, before)).toBe("draft");
  });
});

describe("the members' list", () => {
  const item = (id: string, kind: "workshop" | "talk" | "social", status: "published" | "cancelled" = "published") => ({ id, kind, status });
  const upcoming = [item("next", "workshop"), item("talk", "talk"), item("workshop", "workshop"), item("off", "social", "cancelled")];

  it("counts the events under the filter, not the one featured above it", () => {
    const { next, shown, kinds } = splitUpcoming(upcoming, null);
    expect(next?.id).toBe("next");
    expect(shown.map((event) => event.id)).toEqual(["talk", "workshop", "off"]);
    expect(kinds).toEqual([
      { kind: "workshop", count: 1 },
      { kind: "talk", count: 1 },
      { kind: "social", count: 1 },
    ]);
    expect(splitUpcoming(upcoming, "workshop").shown.map((event) => event.id)).toEqual(["workshop"]);
  });

  it("has nothing to filter when only the featured event is left, but keeps a chosen kind switchable", () => {
    expect(splitUpcoming(upcoming.slice(0, 1), null)).toMatchObject({ others: [], shown: [], kinds: [] });
    expect(splitUpcoming(upcoming.slice(0, 1), "talk").kinds).toEqual([{ kind: "talk", count: 0 }]);
  });
});

describe("windows in club time", () => {
  it("opens the online room 15 minutes before the start and closes it at the end", () => {
    expect(isRoomOpen(event(), at("2027-01-23", "09:44"))).toBe(false);
    expect(isRoomOpen(event(), at("2027-01-23", "09:45"))).toBe(true);
    expect(isRoomOpen(event(), at("2027-01-23", "11:59"))).toBe(true);
    expect(isRoomOpen(event(), at("2027-01-23", "12:00"))).toBe(false);
    expect(isRoomOpen(event({ status: "cancelled" }), at("2027-01-23", "10:00"))).toBe(false);
  });

  it("lets check-in open on any of the event's club days, and only then", () => {
    const trip = event({ startsAt: at("2027-01-22", "09:00"), endsAt: at("2027-01-24", "15:00") });
    expect(canOpenCheckIn(trip, at("2027-01-21", "23:59"))).toBe(false);
    expect(canOpenCheckIn(trip, at("2027-01-22", "00:00"))).toBe(true);
    expect(canOpenCheckIn(trip, at("2027-01-24", "23:00"))).toBe(true);
    expect(canOpenCheckIn(trip, at("2027-01-25", "00:00"))).toBe(false);
    // 11 PM in Bellevue is already the next day in UTC.
    expect(eventPhase(event(), at("2027-01-22", "23:00"))).toBe("upcoming");
    expect(eventPhase(event(), at("2027-01-23", "00:30"))).toBe("today");
  });
});

describe("dates and places", () => {
  it("reads well for one day and for several", () => {
    expect(eventWhen(event())).toBe("Saturday, January 23, 10:00 AM–12:00 PM");
    const trip = { startsAt: at("2027-01-22", "09:00"), endsAt: at("2027-01-24", "15:00") };
    expect(`${eventDay(trip)} · ${eventHours(trip)}`).toBe("Fri, Jan 22 – Sun, Jan 24 · Starts Fri 9:00 AM, ends Sun 3:00 PM");
    expect(eventWhen(trip)).toBe("Fri, Jan 22 – Sun, Jan 24 (starts Fri 9:00 AM, ends Sun 3:00 PM)");
    expect(placeLabel({ location: "Library", hasRoom: true })).toBe("Library, and online");
    expect(placeLabel({ location: "", hasRoom: false })).toBe("Place to be announced");
  });

  it("copies an event to the same weekday and clock time, across daylight saving", () => {
    const march = { startsAt: at("2027-03-13", "10:00"), endsAt: at("2027-03-13", "12:00"), registrationClosesAt: at("2027-03-11", "20:00") };
    // Clocks change on March 14, 2027.
    expect(nextOccurrence(march, at("2027-03-01", "12:00"))).toEqual({
      startsAt: at("2027-03-20", "10:00"),
      endsAt: at("2027-03-20", "12:00"),
      registrationClosesAt: at("2027-03-18", "20:00"),
    });
    expect(nextOccurrence(march, at("2027-04-03", "09:00")).startsAt).toEqual(at("2027-04-10", "10:00"));
  });

  it("round-trips the form's schedule", () => {
    const fields = scheduleFields(event());
    expect(fields).toMatchObject({ date: "2027-01-23", startTime: "10:00", endDate: "2027-01-23", closesDate: "2027-01-21", closesTime: "20:00" });
    expect(scheduleInstants(fields)).toEqual({
      startsAt: event().startsAt,
      endsAt: event().endsAt,
      registrationClosesAt: event().registrationClosesAt,
    });
  });
});

describe("addresses", () => {
  it("never takes the path of another page and never repeats", () => {
    expect(slugBase("Ideas!")).toBe("ideas-event");
    expect(slugBase("Check-in")).toBe("check-in-event");
    expect(slugBase("¿?")).toBe("event");
    expect(freeSlug("debate-night", new Set(["debate-night", "debate-night-2"]))).toBe("debate-night-3");
  });

  it("only prefills complete codes", () => {
    expect(codeFromParam("k7q-2m9")).toBe("K7Q2M9");
    expect(codeFromParam("K7Q2")).toBe("");
    expect(codeFromParam("<script>")).toBe("");
  });
});

describe("the event form", () => {
  const form = {
    title: "Debate night",
    summary: "Two friendly debates.",
    kind: "workshop",
    emoji: "microphone",
    tone: "coral",
    audience: "public",
    date: "2027-01-23",
    startTime: "18:00",
    endTime: "19:30",
    location: "School library",
    locationPublic: "on",
    capacity: "12",
    waitlist: "on",
  };
  const problems = (overrides: Record<string, unknown>) => {
    const parsed = createEventSchema.safeParse({ ...form, ...overrides });
    return parsed.success ? {} : Object.fromEntries(parsed.error.issues.map((issue) => [issue.path[0], issue.message]));
  };

  it("turns club dates and times into instants and keeps the place private unless it can be public", () => {
    const parsed = createEventSchema.parse(form);
    expect(parsed).toMatchObject({ startsAt: at("2027-01-23", "18:00"), endsAt: at("2027-01-23", "19:30"), registrationClosesAt: null, capacity: 12, locationPublic: true });
    expect(createEventSchema.parse({ ...form, audience: "members" }).locationPublic).toBe(false);
    expect(createEventSchema.parse({ ...form, location: "" }).locationPublic).toBe(false);
    expect(createEventSchema.parse({ ...form, capacity: "" }).capacity).toBeNull();
  });

  it("refuses links that aren't plain https and schedules that don't add up", () => {
    for (const onlineUrl of ["http://meet.example.org/a", "javascript:alert(1)", "https://user:pw@meet.example.org", "https://intranet"]) {
      expect(problems({ onlineUrl })).toHaveProperty("onlineUrl");
    }
    expect(createEventSchema.parse({ ...form, onlineUrl: " https://meet.example.org/a " }).onlineUrl).toBe("https://meet.example.org/a");
    expect(problems({ endTime: "17:00" })).toHaveProperty("endTime");
    expect(problems({ endDate: "2027-01-22" })).toHaveProperty("endDate");
    expect(problems({ endDate: "2027-02-22" })).toHaveProperty("endDate");
    expect(problems({ closesDate: "2027-01-23", closesTime: "18:01" })).toHaveProperty("closesDate");
    expect(problems({ closesDate: "2027-01-20" })).toHaveProperty("closesTime");
    expect(problems({ capacity: "0" })).toHaveProperty("capacity");
    expect(problems({ capacity: "lots" })).toHaveProperty("capacity");
    expect(updateEventSchema.safeParse(form).success).toBe(false);
  });

  it("lists what a draft still needs", () => {
    expect(publishProblems({ summary: "", location: "", hasRoom: false })).toHaveLength(2);
    expect(publishProblems({ summary: "Two friendly debates.", location: "", hasRoom: true })).toEqual([]);
  });
});

describe("the form's values", () => {
  it("start a new event that only needs a date", () => {
    const values = newEventValues({ title: "Debate night", details: "With our parents." });
    expect(createEventSchema.safeParse(values).success).toBe(false);
    expect(createEventSchema.parse({ ...values, date: "2027-02-06", endDate: "2027-02-06" })).toMatchObject({
      title: "Debate night",
      description: "With our parents.",
      audience: "members",
      capacity: null,
      onlineUrl: null,
      startsAt: at("2027-02-06", "16:00"),
      endsAt: at("2027-02-06", "17:00"),
      registrationClosesAt: null,
    });
  });

  it("save an untouched event exactly as it was, also across daylight saving", () => {
    const stored = {
      title: "Weekend in Olympia",
      summary: "Two days at the state capitol.",
      description: "**Bring** a jacket.",
      kind: "field_trip" as const,
      emoji: "map",
      tone: "teal" as const,
      audience: "public" as const,
      location: "State Capitol",
      locationPublic: true,
      onlineUrl: "https://meet.example.org/room",
      capacity: 12,
      waitlist: false,
      familyNote: "Please sign the form.",
      startsAt: at("2027-03-13", "09:00"),
      endsAt: at("2027-03-14", "15:00"),
      registrationClosesAt: at("2027-03-11", "20:00"),
    };
    expect(updateEventSchema.parse({ ...eventFormValues(stored), eventId: crypto.randomUUID(), version: 3 })).toMatchObject(stored);
  });
});
