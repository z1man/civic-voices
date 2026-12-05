import { describe, expect, it } from "vitest";
import { CLUB } from "@/config/club";
import { CLUB_VALUES, FAQ_GROUPS, FAQ_TEASER_IDS, findFaqItems, PILLAR_ART, SAFETY_PROMISES, advisorMailto } from "../content";

const items = FAQ_GROUPS.flatMap((group) => group.items);

describe("site content", () => {
  it("gives every FAQ question a unique id (used for anchors and accordion state)", () => {
    const ids = [...items.map((item) => item.id), ...FAQ_GROUPS.map((group) => group.id)];
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("resolves every home-page FAQ teaser question", () => {
    expect(findFaqItems(FAQ_TEASER_IDS).map((item) => item.id)).toEqual([...FAQ_TEASER_IDS]);
  });

  it("has art for every club pillar", () => {
    for (const pillar of CLUB.pillars) expect(PILLAR_ART[pillar.id], pillar.id).toBeDefined();
  });

  it("never prints an email address — the advisor is reached through mailto links only", () => {
    const text = [
      ...items.flatMap((item) => [item.question, item.answer, ...(item.links ?? []).map((link) => link.label)]),
      ...SAFETY_PROMISES.flatMap((promise) => [promise.title, promise.text]),
      ...CLUB_VALUES.flatMap((value) => [value.title, value.text]),
    ].join("\n");
    expect(text).not.toMatch(/[^\s@]+@[^\s@]+\.[a-z]{2,}/i);
    expect(advisorMailto("Joining")).toBe(`mailto:${CLUB.advisor.email}?subject=Joining`);
  });
});
