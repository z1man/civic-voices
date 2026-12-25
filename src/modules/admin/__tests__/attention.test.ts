import { describe, expect, it } from "vitest";
import type { StaffClassList } from "@/modules/classes/staff/queries";
import { attentionItems, teachingAttentionItems } from "../components/overview/attention";
import type { AdminOverview } from "../queries";

const members: NonNullable<AdminOverview["members"]> = {
  total: 12,
  byRole: { admin: 1, leader: 2, member: 8, alumni: 1, guest: 0 },
  consentPending: 1,
  paused: 0,
  newThisWeek: 0,
  mustChangePassword: 0,
};
const overview: AdminOverview = { moderation: null, members, activeInvites: 2, settings: null };

describe("teachingAttentionItems", () => {
  const card = (id: string, change: Partial<StaffClassList["classes"][number]> = {}): StaffClassList["classes"][number] => ({
    id, title: `Class ${id}`, summary: "", emoji: "school", tone: "grape", status: "active", scheduleNote: "", capacity: null,
    updatedAt: new Date(), teachers: [], teaching: true, students: 5, waiting: 0, nextSession: null, ...change,
  });

  it("only counts classes the viewer teaches, so the advisor isn't asked to grade for a student leader", () => {
    const classes = [card("a", { waiting: 2 }), card("b", { waiting: 9, teaching: false }), card("c", { waiting: 4, status: "archived" })];
    const [item, ...rest] = teachingAttentionItems({ classes, today: [] });
    expect(rest).toEqual([]);
    expect(item).toMatchObject({ title: "2 pieces of class work to grade", href: "/admin/classes/a" });
  });

  it("lists today's own sessions until they end", () => {
    const now = new Date("2027-01-12T20:00:00Z");
    const session = (id: string, classId: string, endsAt: string) => ({
      id, classId, classTitle: `Class ${classId}`, title: "Openings", startsAt: new Date("2027-01-12T19:00:00Z"), endsAt: new Date(endsAt),
      status: "scheduled" as const, place: "Room 204", room: null, students: 5, marked: 0,
    });
    const today = [session("s1", "a", "2027-01-12T21:00:00Z"), session("s2", "b", "2027-01-12T21:00:00Z"), session("s3", "a", "2027-01-12T19:30:00Z")];
    const items = teachingAttentionItems({ classes: [card("a"), card("b", { teaching: false })], today }, now);
    expect(items.map((item) => item.href)).toEqual(["/admin/classes/a/sessions/s1"]);
  });
});

it("asks for an invite code only while nobody has joined, so the list can really be empty", () => {
  const keysFor = (people: AdminOverview["members"]) =>
    attentionItems({ moderation: null, members: people, activeInvites: 0, settings: { registrationOpen: true, premoderation: true, hasAnnouncement: false } }).map((item) => item.key);
  expect(keysFor({ ...members, total: 1, byRole: { admin: 1, leader: 0, member: 0, alumni: 0, guest: 0 }, consentPending: 0 })).toEqual(["invites"]);
  expect(keysFor({ ...members, consentPending: 0 })).toEqual([]);
});

describe("attentionItems — community modules", () => {
  it("lists blog takedowns, posts to review and volunteer hours only when there's something to do, most urgent first", () => {
    expect(attentionItems(overview).map((item) => item.key)).toEqual(["consent"]);
    expect(attentionItems(overview, { blog: { actionable: 0, takedownRequests: 0 }, volunteer: { pending: 0, pendingHours: 0 } })).toHaveLength(1);

    const items = attentionItems(overview, { blog: { actionable: 2, takedownRequests: 1 }, volunteer: { pending: 3, pendingHours: 4.5 } });
    expect(items.map((item) => item.key)).toEqual(["blog-takedown", "consent", "blog", "volunteer"]);
    expect(items[0]).toMatchObject({ title: "1 blog takedown request", href: "/admin/blog?status=published" });
    expect(items[2]).toMatchObject({ title: "2 blog posts waiting for review", href: "/admin/blog" });
    expect(items[3]).toMatchObject({ title: "3 volunteer logs to approve", description: "4.5 hours of service waiting for your OK." });
  });
});
