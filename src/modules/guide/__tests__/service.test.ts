import { describe, expect, it } from "vitest";
import { parseSearchQuery } from "@/lib/search/types";
import { ADMIN_NAV, APP_NAV, isModuleLive } from "@/modules/registry";
import { matchEntries } from "../match";
import { topicFor, TOPICS } from "../paths";
import { chaptersFor, guideEntries, guidePaths, neighbors } from "../service";

describe("the link from a page to the guide", () => {
  const places = new Set([...guidePaths(), ...guideEntries().map((entry) => entry.href)]);
  const exists = (topic: string | null) => places.has(`/guide/${topic}`);

  it("leads to a topic that exists, from every page in the menus", () => {
    for (const { href } of [...APP_NAV, ...ADMIN_NAV].filter((item) => isModuleLive(item.module))) {
      for (const role of ["admin", "leader", "member", "guest"] as const) expect(exists(topicFor(href, role)), `${href} → ${topicFor(href, role)}`).toBe(true);
    }
    for (const [address, topic] of TOPICS) {
      expect(exists(topic), `${address} → ${topic}`).toBe(true);
      // Nothing earlier or later in the list hides it.
      if (address !== "/admin" && !address.startsWith("/live/")) expect(topicFor(address.replaceAll("*", "abc"), "admin"), address).toBe(topic);
    }
  });

  it("knows the pages below a page", () => {
    expect(topicFor("/classes/abc", "member")).toBe("students/classes");
    expect(topicFor("/classes/abc/sessions/1", "member")).toBe("students/classes#attend-session");
    expect(topicFor("/hub/settings", "member")).toBe("students/account");
    expect(topicFor("/admin/classes/abc", "leader")).toBe("leaders/classes");
    expect(topicFor("/admin/classes/abc/assignments/1/edit", "leader")).toBe("leaders/assignments");
    expect(topicFor("/live/room-1", "leader")).toBe("leaders/live-quiz");
    expect(topicFor("/live/room-1", "member")).toBe("students/practice#live-quiz");
    expect([topicFor("/admin", "admin"), topicFor("/admin", "leader")]).toEqual(["advisor/oversight#overview", "leaders/console"]);
    expect(topicFor("/hubble", "member")).toBeNull();
  });
});

describe("the search", () => {
  const find = (text: string, role?: "member" | "leader" | "admin") =>
    matchEntries(guideEntries(), parseSearchQuery(text)!, chaptersFor(role)).map((entry) => entry.href.replace("/guide/", ""));

  it("finds a task by the reader's words, and shows their own chapter first", () => {
    expect(find("turn in homework", "member")[0]).toBe("students/classes#turn-in");
    expect(find("join class", "member")[0]).toBe("students/classes#join-class");
    for (const role of [undefined, "member", "admin"] as const) expect(find("change my name", role)[0]).toBe("students/first-steps#profile");
    expect(find("zzz", "member")).toEqual([]);
  });

  // What readers typed when they tried the guide.
  it.each([
    ["my child is 12", undefined, ["visitors/families#permission"]],
    ["allow my child to post", undefined, ["visitors/families#permission"]],
    ["why can't I post", undefined, ["visitors/join#under-13", "students/discussions#approval"]],
    ["who can see my posts", "member", ["students/safety#visible"]],
    ["delete my post", "member", ["students/discussions#edit-delete"]],
    ["sign up", undefined, ["visitors/join#create-account"]],
    ["signup", undefined, ["visitors/join#create-account"]],
    ["When does the club meet?", undefined, ["visitors/look-around#whats-on"]],
    ["AI", "admin", ["advisor/oversight#feedback"]],
  ] as const)("understands “%s”", (text, role, expected) => {
    const first = find(text, role).slice(0, 4);
    for (const href of expected) expect(first, first.join(" ")).toContain(href);
  });
});

it("leads from one topic to the next, across chapters", () => {
  expect(neighbors("visitors", "look-around").previous).toBeUndefined();
  expect(neighbors("visitors", "guest-account").next?.chapter.id).toBe("students");
});
