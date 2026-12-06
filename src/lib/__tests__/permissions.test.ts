import { describe, expect, it } from "vitest";
import { can, hasRole, rolesWith } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";

const as = (role: SessionUser["role"], extra: Partial<SessionUser> = {}) => ({
  role,
  banned: false,
  consentStatus: "not_required" as SessionUser["consentStatus"],
  ...extra,
});

describe("permissions", () => {
  it("follows the role matrix", () => {
    expect(can(as("admin"), "users.manage")).toBe(true);
    expect(can(as("leader"), "users.manage")).toBe(false);
    expect(can(as("leader"), "content.moderate")).toBe(true);
    expect(can(as("member"), "content.moderate")).toBe(false);
    expect(can(as("member"), "content.post")).toBe(true);
    expect(can(as("alumni"), "blog.write")).toBe(true);
    expect(can(as("guest"), "content.post")).toBe(false);
    expect(can(as("guest"), "games.play")).toBe(true);
    expect(can(as("guest"), "rewards.earn")).toBe(false);
    expect(can(as("admin"), "volunteer.approve")).toBe(true);
    expect(can(as("leader"), "volunteer.approve")).toBe(false);
    expect(can(as("guest"), "feedback.submit")).toBe(true);
    expect(can(as("admin"), "feedback.manage")).toBe(true);
    expect(can(as("leader"), "feedback.manage")).toBe(false);
  });

  it("blocks posting until parental consent is confirmed, but not learning or playing", () => {
    const pending = as("member", { consentStatus: "pending" });
    expect(can(pending, "content.post")).toBe(false);
    expect(can(pending, "blog.write")).toBe(false);
    expect(can(pending, "feedback.submit")).toBe(false);
    expect(can(pending, "learn.use")).toBe(true);
    expect(can(pending, "games.play")).toBe(true);
    expect(can(pending, "rewards.earn")).toBe(true);
    expect(can(as("member", { consentStatus: "granted" }), "content.post")).toBe(true);
  });

  it("denies everything to banned or signed-out users", () => {
    expect(can(as("admin", { banned: true }), "games.play")).toBe(false);
    expect(can(null, "learn.use")).toBe(false);
    expect(hasRole(as("leader", { banned: true }), "leader")).toBe(false);
    expect(hasRole(as("leader"), "admin", "leader")).toBe(true);
  });

  it("lists roles per permission", () => {
    expect(rolesWith("content.moderate")).toEqual(["admin", "leader"]);
  });
});
