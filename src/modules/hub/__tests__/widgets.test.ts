import { describe, expect, it } from "vitest";
import { selectWidgets, type HubWidget } from "../widgets";

const widget = (id: string, module: HubWidget["module"], order: number, extra: Partial<HubWidget> = {}): HubWidget => ({
  id,
  module,
  area: "main",
  order,
  render: () => null,
  ...extra,
});

describe("selectWidgets", () => {
  const member = { role: "member", banned: false, consentStatus: "not_required" } as const;

  it("only renders widgets of built modules the viewer may use, in order", () => {
    const widgets = [
      widget("learn.continue", "learn", 20),
      widget("forum.latest", "forum", 10),
      widget("meetings.rsvp", "meetings", 5),
      widget("practice.daily", "practice", 15, { permission: "quizzes.manage" }),
    ];
    expect(selectWidgets(widgets, member, ["learn", "forum", "practice"]).map((w) => w.id)).toEqual(["forum.latest", "learn.continue"]);
    expect(selectWidgets(widgets, { ...member, role: "leader" }, ["learn", "forum", "practice"]).map((w) => w.id)).toEqual([
      "forum.latest",
      "practice.daily",
      "learn.continue",
    ]);
    expect(selectWidgets(widgets, member, ["hub"])).toEqual([]);
  });
});
