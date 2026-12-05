import { describe, expect, it } from "vitest";
import { checkText, hasProfanity } from "@/lib/moderation/filter";

describe("checkText", () => {
  it("passes ordinary club writing", () => {
    for (const text of [
      "I love civics and public speaking!",
      "The pen is mightier than the sword.",
      "Grapes are tasty and the class was great.",
      "The bill passed 52-48 in the Senate in 2027.",
      "We meet Tuesdays at 4:20 PM in room 205.",
      "There were 5 cars on the road and 3 dogs on the way home.",
      "I scored 1000 points in 2048!",
      "Scunthorpe is a town in England.",
    ]) {
      expect(checkText(text), text).toEqual({ ok: true, flags: [], censored: text });
    }
  });

  it("flags and stars out profanity, including obfuscated spellings", () => {
    const result = checkText("This is a fucking great idea");
    expect(result.ok).toBe(false);
    expect(result.flags).toEqual(["profanity"]);
    expect(result.censored).toBe("This is a ****ing great idea");
    expect(hasProfanity("fuuuuck")).toBe(true);
    expect(hasProfanity("ƒuck")).toBe(true);
    expect(hasProfanity("sh1t")).toBe(true);
    expect(checkText("stfu please").flags).toContain("profanity");
  });

  it("detects and removes email addresses", () => {
    const result = checkText("Email me at kid.name@gmail.com please");
    expect(result.flags).toEqual(["email"]);
    expect(result.censored).toBe("Email me at [removed] please");
  });

  it("detects phone numbers in common formats", () => {
    for (const text of ["call 425-555-0123", "my number is (425) 555 0123", "text +1 425.555.0123", "4255550123"]) {
      expect(checkText(text).flags, text).toContain("phone");
    }
  });

  it("detects street addresses", () => {
    expect(checkText("I live at 123 Main St in Bellevue").censored).toBe("I live at [removed] in Bellevue");
    expect(checkText("my house is 4567 NE 8th Street").flags).toContain("address");
    expect(checkText("come to 12 elm ct after school").flags).toContain("address");
  });

  it("detects social profiles and messaging handles", () => {
    for (const text of [
      "add me on snap: cool_kid12",
      "my insta is @civic.kid",
      "check out https://www.instagram.com/someone",
      "join discord.gg/abc123",
      "follow tiktok.com/@dancer",
    ]) {
      expect(checkText(text).flags, text).toContain("social");
    }
  });

  it("reports multiple problems at once", () => {
    const result = checkText("shit, email me: a@b.co or call 425-555-0123");
    expect(result.flags.sort()).toEqual(["email", "phone", "profanity"]);
    expect(result.censored).not.toMatch(/a@b\.co|0123/);
  });
});
