import { describe, expect, it } from "vitest";
import { scoreAnswer } from "../service";

describe("live speed scoring", () => {
  it("keeps accuracy primary and computes the speed bonus from elapsed time", () => {
    expect(scoreAnswer(false, 0, 30_000)).toBe(0);
    expect(scoreAnswer(true, 0, 30_000)).toBe(1000);
    expect(scoreAnswer(true, 15_000, 30_000)).toBe(750);
    expect(scoreAnswer(true, 29_999, 30_000)).toBe(500);
    expect(scoreAnswer(true, -50, 30_000)).toBe(1000);
    expect(scoreAnswer(true, 40_000, 30_000)).toBe(500);
    expect(() => scoreAnswer(true, Number.NaN, 30_000)).toThrow();
    expect(() => scoreAnswer(true, 0, 0)).toThrow();
  });
});
