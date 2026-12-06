import { describe, expect, it } from "vitest";
import { attentionItems } from "../components/overview/attention";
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
