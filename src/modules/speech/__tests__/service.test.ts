import { describe, expect, it } from "vitest";
import { getSpeechType, TABLE_TOPICS, timingSchema } from "../content";
import { drawTopic, elapsedMs, INITIAL_TIMER, pauseTimer, startTimer, timingLight } from "../service";
import { feedbackInputSchema, logInputSchema } from "../validation";

describe("timing lights", () => {
  const timing = getSpeechType("table-topics")!;
  it.each([
    [0, "ready"], [59_999, "ready"], [60_000, "green"], [89_999, "green"],
    [90_000, "yellow"], [119_999, "yellow"], [120_000, "red"], [149_999, "red"],
    [150_000, "overtime"], [900_000, "overtime"],
  ])("uses the supplied thresholds at %i ms", (time, expected) => {
    expect(timingLight(time, timing)).toBe(expected);
  });

  it("tracks elapsed timestamps through suspension and excludes paused time", () => {
    const running = startTimer(INITIAL_TIMER, 1000);
    expect(startTimer(running, 2000)).toEqual(running);
    expect(elapsedMs(running, 91_000)).toBe(90_000);
    const paused = pauseTimer(running, 121_000);
    expect(elapsedMs(paused, 300_000)).toBe(120_000);
    expect(elapsedMs(startTimer(paused, 300_000), 330_000)).toBe(150_000);
    expect(elapsedMs(INITIAL_TIMER, 999_000)).toBe(0);
  });

  it("rejects non-increasing, fractional, or unsafe custom timings", () => {
    for (const changes of [{ yellowSec: 60 }, { redSec: 80 }, { greenSec: -1 }, { greenSec: 1.5 }, { redSec: 7201 }, { graceSec: 301 }]) {
      expect(timingSchema.safeParse({ ...timing, ...changes }).success).toBe(false);
    }
    expect(timingLight(120_000, { ...timing, graceSec: 0 })).toBe("overtime");
  });
});

describe("Table Topics deck", () => {
  it("draws all 150 supplied prompts without repeats and stops at exhaustion", () => {
    const seen: string[] = [];
    while (seen.length < 150) {
      const next = drawTopic(TABLE_TOPICS, seen, 0.6);
      expect(next).not.toBeNull();
      expect(seen).not.toContain(next!.id);
      seen.push(next!.id);
    }
    expect(drawTopic(TABLE_TOPICS, seen, 0)).toBeNull();
    expect(drawTopic(TABLE_TOPICS, [], 0)?.id).toBe(TABLE_TOPICS[0].id);
  });

  it("keeps category/level selections and skips seen cards across filters", () => {
    const civicWarmup = TABLE_TOPICS.filter((topic) => topic.category === "civic" && topic.level === "warmup");
    const first = drawTopic(civicWarmup, [], 1)!;
    const next = drawTopic(civicWarmup, [first.id], 1)!;
    expect(next.category).toBe("civic");
    expect(next.level).toBe("warmup");
    expect(next.id).not.toBe(first.id);
    expect(drawTopic([], [], 0)).toBeNull();
  });
});

describe("input bounds", () => {
  it("rejects oversized log text and invalid durations", () => {
    const log = { id: crypto.randomUUID(), title: "My first speech", speechTypeId: "table-topics", spokenOn: "2020-01-05", durationSec: 90, reflection: "" };
    for (const changes of [{ durationSec: 0 }, { durationSec: 7201 }, { durationSec: 2.5 }, { reflection: "x".repeat(3001) }, { speechTypeId: "invented" }, { spokenOn: "2026-02-30" }]) {
      expect(logInputSchema.safeParse({ ...log, ...changes }).success).toBe(false);
    }
  });

  it("accepts only the supplied rubric choices, never aggregate scores or rewards", () => {
    const ratings = { structure: 3, "delivery-voice": 3, "body-language": 3, "content-evidence": 3, "audience-connection": 3, language: 3, "time-management": 3 };
    const feedback = { logId: crypto.randomUUID(), ratings, glow: "Your opening was clear.", grow: "Try a pause before your close.", example: "Your first example made the idea clear." };
    expect(feedbackInputSchema.safeParse(feedback).success).toBe(true);
    expect(feedbackInputSchema.safeParse({ ...feedback, ratings: { ...ratings, structure: 5 } }).success).toBe(false);
    expect(feedbackInputSchema.safeParse({ ...feedback, ratings: { ...ratings, structure: 1.5 } }).success).toBe(false);
    expect(feedbackInputSchema.safeParse({ ...feedback, ratings: { ...ratings, bonus: 100 } }).success).toBe(false);
    expect(feedbackInputSchema.safeParse({ ...feedback, xp: 10000 }).success).toBe(false);
  });
});
