import { describe, expect, it } from "vitest";
import { CLUB } from "@/config/club";
import { checkText } from "@/lib/moderation/filter";
import { clubDateTime } from "@/lib/time";
import { demoAnnouncements } from "../seed";
import { bannerFor, dayLabel, isBannerOf, momentLabel, phaseOf, publishPlan, reachBreakdown, safeLink, savedMessage, unsafeLinks, type PlanInput } from "../service";
import { announcementInputSchema } from "../validation";

const at = clubDateTime;
const NOW = at("2026-12-24", "09:00");

describe("phases", () => {
  const timing = (publishAt: Date | null, expiresAt: Date | null = null) => ({ status: "published" as const, publishAt, expiresAt });

  it("start exactly at the publish time and end exactly at the expiry time", () => {
    const start = at("2027-01-05", "08:00");
    const end = at("2027-01-08", "23:59");
    const ms = (date: Date, offset: number) => new Date(date.getTime() + offset);
    expect(phaseOf(timing(start, end), ms(start, -1))).toBe("scheduled");
    expect(phaseOf(timing(start, end), start)).toBe("live");
    expect(phaseOf(timing(start, end), ms(end, -1))).toBe("live");
    expect(phaseOf(timing(start, end), end)).toBe("expired");
    expect(phaseOf({ ...timing(start), status: "draft" }, end)).toBe("draft");
    expect(phaseOf({ ...timing(start), status: "archived" }, end)).toBe("archived");
  });
});

describe("dates in club time", () => {
  it("name the year only when it isn't this one", () => {
    expect(momentLabel(at("2026-12-31", "08:00"), NOW)).toBe("Thu, Dec 31 at 8:00 AM");
    expect(momentLabel(at("2027-01-05", "16:20"), NOW)).toBe("Tue, Jan 5, 2027 at 4:20 PM");
    expect(dayLabel(at("2026-12-24", "23:30"), NOW)).toBe("Today");
    expect(dayLabel(at("2027-01-05", "08:00"), NOW)).toBe("Tue, Jan 5, 2027");
  });
});

describe("links", () => {
  it("are https addresses or pages on this site, never anything else", () => {
    expect(safeLink(" https://www.kcls.org/teens ")).toBe("https://www.kcls.org/teens");
    expect(safeLink("/meetings?tab=past")).toBe("/meetings?tab=past");
    for (const bad of ["javascript:alert(1)", "http://example.org", "//evil.example", "/\\evil.example", "https://user:pw@example.org", "intranet", ""]) {
      expect(safeLink(bad), bad).toBeNull();
    }
  });

  it("are found wherever Markdown would turn them into links", () => {
    expect(unsafeLinks("See [the list](javascript:alert(1)) or [this](http://example.org/a).")).toEqual(["javascript:alert(1", "http://example.org/a"]);
    expect(unsafeLinks("[ref]: http://example.org\nand <ftp://example.org/file>")).toEqual(["http://example.org", "ftp://example.org/file"]);
    expect(unsafeLinks("Go to www.example.org, or (http://example.com).")).toEqual(["www.example.org", "http://example.com"]);
    expect(unsafeLinks("[home](//evil.example) and [relative](meetings)")).toEqual(["//evil.example", "meetings"]);
    expect(
      unsafeLinks(
        `Fine: https://www.example.org/a_(b). [RSVP](/meetings), [write](mailto:${CLUB.advisor.email}?subject=Hi), \`http://in.code\` and\n\`\`\`\nhttp://in.a.block\n\`\`\``,
      ),
    ).toEqual([]);
  });
});

describe("the editor's input", () => {
  const input = {
    id: crypto.randomUUID(),
    version: 0,
    intent: "publish",
    title: "  Room   change ",
    body: "We meet in the library.",
    category: "news",
    audience: "members",
  };
  const errors = (changes: Record<string, unknown>) => {
    const parsed = announcementInputSchema.safeParse({ ...input, ...changes });
    return parsed.success ? {} : Object.fromEntries(parsed.error.issues.map((issue) => [issue.path.join("."), issue.message]));
  };

  it("reports every problem at once, on its own field", () => {
    expect(announcementInputSchema.parse(input).title).toBe("Room change");
    expect(errors({ title: "Hi", body: "", linkUrl: "http://example.org" })).toMatchObject({
      title: expect.stringContaining("at least 3"),
      body: expect.stringContaining("before you publish"),
      linkUrl: expect.stringContaining("https://"),
    });
    expect(errors({ intent: "draft", body: "" })).toEqual({});
    expect(errors({ linkLabel: "Sign up" })).toHaveProperty("linkUrl");
    expect(errors({ body: "[x](http://example.org)" }).body).toContain("http://example.org");
    expect(Object.keys(errors({ intent: "schedule" })).sort()).toEqual(["publishDate", "publishTime"]);
    expect(errors({ intent: "schedule", publishDate: "2027-02-30", publishTime: "08:00" })).toHaveProperty("publishDate");
    expect(Object.keys(errors({ expires: true })).sort()).toEqual(["expiresDate", "expiresTime"]);
  });
});

describe("the publishing plan", () => {
  const plan = (changes: Partial<PlanInput> = {}) =>
    publishPlan(
      {
        audience: "members",
        live: false,
        ended: false,
        publishAt: null,
        expiresAt: null,
        pinned: false,
        needsAck: false,
        confirmed: 0,
        confirmAgain: false,
        reach: { total: 42, byRole: { guest: 1, member: 36, leader: 4, admin: 1 } },
        notifiedAt: null,
        ...changes,
      },
      NOW,
    ).map((line) => line.text);

  it("says who sees it, when, and who is notified", () => {
    expect(plan({ audience: "public", pinned: true, needsAck: true })).toEqual([
      "Visible to everyone on the internet",
      "Goes live as soon as you publish",
      "42 people will get a notification",
      "Stays up until someone takes it down",
      "Stays at the top of the notice board",
      "Readers are asked to confirm they read it",
    ]);
    expect(plan({ publishAt: at("2027-01-05", "08:00"), expiresAt: at("2027-01-08", "23:59") })).toEqual(
      expect.arrayContaining(["Goes live Tue, Jan 5, 2027 at 8:00 AM, Pacific time", "Comes down Fri, Jan 8, 2027 at 11:59 PM, Pacific time"]),
    );
    expect(reachBreakdown({ guest: 1, member: 36, leader: 4, admin: 1 })).toBe("36 members, 4 student leaders, 1 advisor, 1 guest");
  });

  it("never promises a second notification", () => {
    expect(plan({ live: true, notifiedAt: at("2026-12-20", "08:00") })).toContain("Nobody gets another notification");
    expect(plan({ notifiedAt: at("2026-12-20", "08:00") }).join(" ")).not.toContain("will get a notification");
    expect(plan({ reach: { total: 0, byRole: {} } }).join(" ")).toContain("no notification goes out");
  });

  it("promises nothing for a post that has ended, unless it gets a later end date", () => {
    const ended = { live: true, ended: true, audience: "public", pinned: true, needsAck: true } as const;
    for (const expiresAt of [at("2026-12-23", "23:59"), "unset"] as const) {
      expect(plan({ ...ended, expiresAt })).toEqual(["It has ended, so readers can't see your changes", "Nobody gets a notification"]);
    }
    for (const expiresAt of [at("2027-01-08", "23:59"), null]) {
      expect(plan({ ...ended, expiresAt })).toEqual(expect.arrayContaining(["Visible to everyone on the internet", "It's back up as soon as you save", "42 people will get a notification"]));
    }
  });

  it("says what happens to earlier confirmations", () => {
    expect(plan({ live: true, needsAck: true, confirmed: 1 })).toContain("1 person stays confirmed");
    expect(plan({ live: true, needsAck: true, confirmed: 12, confirmAgain: true })).toContain("Everyone is asked to confirm again");
  });
});

describe("the message after saving", () => {
  it("never calls changes live that readers can't see", () => {
    const saved = { phase: "live" as const, publishAt: NOW, notified: null, askedAgain: false };
    expect(savedMessage(saved, false, NOW)).toBe("Changes are live.");
    expect(savedMessage({ ...saved, phase: "expired" }, false, NOW)).toBe("Saved. It has ended, so readers can't see it until you change the end date.");
    expect(savedMessage({ ...saved, askedAgain: true }, false, NOW)).toBe("Changes are live. Everyone is asked to confirm again.");
    expect(savedMessage({ ...saved, notified: 1 }, true, NOW)).toBe("Published. 1 person was notified.");
  });
});

describe("the site banner", () => {
  it("shows the title, links to the notice board and matches only its own post", () => {
    const banner = bannerFor({ slug: "snow-day", title: "No meeting on Tuesday", category: "safety" });
    expect(banner).toEqual({ text: "No meeting on Tuesday", href: "/announcements/snow-day", tone: "warning" });
    expect(isBannerOf(banner, "snow-day")).toBe(true);
    expect(isBannerOf(banner, "snow-day-2")).toBe(false);
    expect(isBannerOf(null, "snow-day")).toBe(false);
  });
});

describe("demo posts", () => {
  it("follow the same rules as anything staff write", () => {
    for (const post of demoAnnouncements({ adminId: "a", leaderId: "l" }, NOW)) {
      const text = `${post.title}\n${post.summary}\n${post.body}\n${post.linkLabel}`;
      expect(checkText(text).flags, post.slug).toEqual([]);
      expect(unsafeLinks(post.body ?? ""), post.slug).toEqual([]);
      expect(safeLink(post.linkUrl ?? ""), post.slug).toBe(post.linkUrl);
    }
  });
});
