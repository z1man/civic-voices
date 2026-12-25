import { describe, expect, it } from "vitest";
import {
  actorWithoutAccount,
  AUDIT_ACTION_GROUPS,
  countdownLabel,
  dayKeyDiff,
  describeAuditEntry,
  expiryLabel,
  greetingFor,
  maskInviteCode,
  memberFilterQuery,
  parseAuditFilters,
  parseCardCopies,
  parseMemberFilters,
  signupUrl,
  toQueryString,
} from "../service";

describe("invite helpers", () => {
  it("masks the second half of invite codes", () => {
    expect(maskInviteCode("CIVIC-7KQ2-M9XP")).toBe("CIVIC-7KQ2-••••");
    expect(maskInviteCode("ABCDEFGH")).toBe("ABCD••••");
    expect(maskInviteCode("ABC")).toBe("••••");
  });

  it("builds the sign-up link (the only URL a code may appear in)", () => {
    expect(signupUrl("https://civicvoices.org/", "CIVIC-7KQ2-M9XP")).toBe("https://civicvoices.org/signup?code=CIVIC-7KQ2-M9XP");
  });

  it("describes expiry relative to now", () => {
    const now = new Date("2027-01-05T12:00:00Z");
    expect(expiryLabel(null, now)).toBe("Never expires");
    expect(expiryLabel(new Date("2027-01-04T12:00:00Z"), now)).toBe("Expired");
    expect(expiryLabel(new Date("2027-01-05T18:00:00Z"), now)).toBe("Expires within a day");
    expect(expiryLabel(new Date("2027-01-12T12:00:00Z"), now)).toBe("Expires in 7 days");
  });

  it("only accepts the supported card sheet sizes", () => {
    expect(parseCardCopies({ copies: "8" })).toBe(8);
    expect(parseCardCopies({ copies: "3" })).toBe(1);
    expect(parseCardCopies({})).toBe(1);
  });
});

describe("member filters", () => {
  it("parses and normalizes search params, ignoring unknown values", () => {
    const filters = parseMemberFilters({ q: "  maya ", role: "wizard", consent: "pending", status: "paused", sort: "name", page: "3" });
    expect(filters).toEqual({ q: "maya", role: undefined, consent: "pending", status: "paused", sort: "name", page: 3 });
    expect(parseMemberFilters({ page: "-2" }).page).toBe(1);
  });

  it("round-trips to a query string without defaults or the page", () => {
    const query = memberFilterQuery({ q: "maya r ", role: "leader", sort: "newest", page: 4 });
    expect(toQueryString(query)).toBe("?q=maya+r&role=leader");
    expect(toQueryString(memberFilterQuery({ q: "", sort: "newest", page: 1 }))).toBe("");
  });
});

describe("audit filters", () => {
  it("keeps only well-formed filters", () => {
    expect(parseAuditFilters({ action: "user.role_changed", actor: "abc-123", before: "2027-01-05T00:00:00.000Z" })).toEqual({
      action: "user.role_changed",
      actorId: "abc-123",
      targetType: undefined,
      targetId: undefined,
      before: new Date("2027-01-05T00:00:00.000Z"),
    });
    expect(parseAuditFilters({ action: "drop table", actor: "x;y", before: "soon", targetId: "abc" })).toEqual({
      action: undefined,
      actorId: undefined,
      targetType: undefined,
      targetId: undefined,
      before: undefined,
    });
  });
});

describe("describeAuditEntry", () => {
  const entry = (action: string, meta: Record<string, unknown> | null, target: { targetType?: string; targetId?: string } = {}) => ({
    action,
    meta,
    targetType: target.targetType ?? null,
    targetId: target.targetId ?? null,
  });

  it("writes member changes as readable sentences", () => {
    expect(describeAuditEntry(entry("user.role_changed", { from: "member", to: "leader", username: "maya_r" })).summary).toBe(
      "Changed @maya_r's role from Member to Student Leader",
    );
    expect(describeAuditEntry(entry("user.consent_changed", { from: "pending", to: "granted", username: "leo" })).summary).toBe(
      "Confirmed parent consent for @leo",
    );
    const paused = describeAuditEntry(entry("user.banned", { reason: "Spam", expiresInDays: 7, username: "sam" }));
    expect(paused).toMatchObject({ summary: "Paused @sam's account for 7 days", detail: "Reason: “Spam”", category: "members" });
  });

  it("prefers the member's current username over the one stored in the entry", () => {
    const users = { u1: { username: "maya_new", displayName: "Maya R." } };
    const result = describeAuditEntry(entry("user.password_reset", { username: "maya_old" }, { targetType: "user", targetId: "u1" }), { users });
    expect(result.summary).toBe("Reset @maya_new's password");
  });

  it("never shows a full invite code", () => {
    const created = describeAuditEntry(entry("invite.created", { code: "CIVIC-7KQ2-M9XP", role: "member", maxUses: 30, expiresInDays: 7 }));
    expect(created.summary).toBe("Created a Member invite CIVIC-7KQ2-••••");
    expect(created.detail).toBe("30 uses · expires in 7 days");
    expect(JSON.stringify(created)).not.toContain("M9XP");
    expect(describeAuditEntry(entry("invite.revoked", { code: "CIVIC-7KQ2-M9XP" })).summary).toBe("Revoked invite CIVIC-7KQ2-••••");
  });

  it("describes module actions and who did them", () => {
    expect(describeAuditEntry(entry("meeting.check_in_opened", null)).summary).toBe("Opened meeting check-in");
    expect(describeAuditEntry(entry("feedback.replied", { number: 12, by: "agent" }))).toMatchObject({
      summary: "Replied to member feedback",
      detail: "Feedback #12",
    });
    expect([{ by: "agent" }, { by: "staff" }].map((meta) => actorWithoutAccount(entry("feedback.replied", meta)))).toEqual(["AI dev assistant", "A deleted account"]);
    expect(actorWithoutAccount(entry("seed.admin_created", null))).toBe("System");
    expect(describeAuditEntry(entry("volunteer.log_rejected", { note: "Add the date" })).detail).toBe("Note: “Add the date”");
    expect(describeAuditEntry(entry("class.work_returned", { class: "Debate Basics", title: "Opening statement", username: "maya_r", attempt: 2 }))).toMatchObject({
      summary: "Returned a graded assignment",
      detail: "“Debate Basics” · “Opening statement” · @maya_r",
    });
    expect(describeAuditEntry(entry("qa.something_new", null)).summary).toBe("Q&A: something new");
    expect(AUDIT_ACTION_GROUPS.flatMap((group) => group.options).some((option) => option.value === "blog.published")).toBe(true);
  });

  it("describes moderation and reports", () => {
    const sourceLabels = { forum_post: "Forum replies" };
    expect(describeAuditEntry(entry("content.status_changed", { from: "pending", to: "published" }, { targetType: "forum_post" }), { sourceLabels }).summary).toBe(
      "Approved an item in Forum replies",
    );
    expect(describeAuditEntry(entry("content.status_changed", { to: "hidden", note: "Phone number" }, { targetType: "qa_answer" }))).toMatchObject({
      summary: "Hid a qa answer",
      detail: "Note: “Phone number”",
    });
    expect(describeAuditEntry(entry("report.resolved", { contentStatus: "hidden" })).summary).toBe("Resolved a report and hid the content");
    expect(describeAuditEntry(entry("report.dismissed", {})).summary).toBe("Dismissed a report");
  });

  it("describes settings changes", () => {
    expect(describeAuditEntry(entry("settings.updated", { value: false }, { targetId: "registrationOpen" })).summary).toBe("Paused sign-ups");
    expect(describeAuditEntry(entry("settings.updated", { value: true }, { targetId: "premoderation" })).summary).toBe("Turned pre-moderation on");
    expect(describeAuditEntry(entry("settings.updated", { value: null }, { targetId: "announcement" })).summary).toBe("Took the site banner down");
    expect(describeAuditEntry(entry("settings.updated", { value: { text: "No meeting Tuesday", tone: "info" } }, { targetId: "announcement" }))).toMatchObject({
      summary: "Updated the site banner",
      detail: "“No meeting Tuesday”",
    });
  });

  it("falls back to a humanized action for other modules", () => {
    expect(describeAuditEntry(entry("meeting.attendance_updated", { count: 12 }))).toEqual({ category: "other", summary: "Meeting: attendance updated", detail: undefined });
  });
});

describe("overview helpers", () => {
  it("greets by club time of day", () => {
    expect(greetingFor(9)).toBe("Good morning");
    expect(greetingFor(13)).toBe("Good afternoon");
    expect(greetingFor(19)).toBe("Good evening");
  });

  it("counts down to the next meeting in club days", () => {
    expect(dayKeyDiff("2026-12-30", "2027-01-05")).toBe(6);
    expect(countdownLabel(0)).toBe("Today");
    expect(countdownLabel(1)).toBe("Tomorrow");
    expect(countdownLabel(6)).toBe("In 6 days");
    expect(countdownLabel(32)).toBe("In 32 days");
    expect(countdownLabel(120)).toBe("In about 4 months");
  });
});
