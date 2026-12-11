import { describe, expect, it } from "vitest";
import { buildWeeklyActivity, calculateStreaks } from "./analytics";

describe("learning activity analytics", () => {
  it("counts a streak from today or yesterday and resets after a gap", () => {
    expect(
      calculateStreaks(
        ["2026-12-08", "2026-12-09", "2026-12-10"],
        new Date("2026-12-11T10:00:00Z"),
      ),
    ).toEqual({ currentStreak: 3, longestStreak: 3 });
    expect(
      calculateStreaks(["2026-12-08"], new Date("2026-12-11T10:00:00Z")),
    ).toMatchObject({ currentStreak: 0, longestStreak: 1 });
  });

  it("fills empty days and aggregates tracked activity into the last seven UTC days", () => {
    const activity = buildWeeklyActivity(
      [
        {
          day: "2026-12-11",
          seconds: 180,
          activityCount: 2,
          flashcardsReviewed: 1,
          quizzesTaken: 1,
        },
      ],
      new Date("2026-12-11T12:00:00Z"),
    );
    expect(activity).toHaveLength(7);
    expect(activity[6]).toMatchObject({
      day: "2026-12-11",
      minutes: 3,
      activities: 2,
      flashcardsReviewed: 1,
      quizzesTaken: 1,
    });
    expect(activity[0].activities).toBe(0);
  });
});
