import { describe, expect, it } from "vitest";
import { calculateSM2, reviewScore } from "./sm2";

describe("SM-2 scheduling", () => {
  const today = new Date("2026-12-11T00:00:00.000Z");
  const initial = { easeFactor: 2.5, intervalDays: 0, repetitions: 0 };

  it("repeats a forgotten card tomorrow and resets repetitions", () => {
    const result = calculateSM2(
      { easeFactor: 1.3, intervalDays: 30, repetitions: 5 },
      "AGAIN",
      today,
    );
    expect(result).toMatchObject({
      easeFactor: 1.3,
      intervalDays: 1,
      repetitions: 0,
      nextReviewAt: new Date("2026-12-12T00:00:00.000Z"),
    });
  });

  it("uses the standard first and second successful intervals", () => {
    const first = calculateSM2(initial, "GOOD", today);
    const second = calculateSM2(
      { ...initial, ...first },
      "GOOD",
      today,
    );
    expect(first.intervalDays).toBe(1);
    expect(first.repetitions).toBe(1);
    expect(second.intervalDays).toBe(6);
    expect(second.repetitions).toBe(2);
  });

  it("updates ease factors by the quality rating and floors them at 1.3", () => {
    expect(calculateSM2(initial, "EASY", today).easeFactor).toBe(2.6);
    expect(calculateSM2(initial, "HARD", today).easeFactor).toBeCloseTo(2.36);
    expect(reviewScore("AGAIN")).toBe(0);
    expect(reviewScore("EASY")).toBe(1);
  });
});
