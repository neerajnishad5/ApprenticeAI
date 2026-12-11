export type ReviewRating = "AGAIN" | "HARD" | "GOOD" | "EASY";

export type ReviewSchedule = {
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
};

export function calculateSM2(
  schedule: ReviewSchedule,
  rating: ReviewRating,
  reviewedAt = new Date(),
) {
  const quality = { AGAIN: 0, HARD: 3, GOOD: 4, EASY: 5 }[rating];
  const easeFactor = Math.max(
    1.3,
    schedule.easeFactor +
      0.1 -
      (5 - quality) * (0.08 + (5 - quality) * 0.02),
  );
  const repetitions = quality < 3 ? 0 : schedule.repetitions + 1;
  const intervalDays =
    quality < 3
      ? 1
      : repetitions === 1
        ? 1
        : repetitions === 2
          ? 6
          : Math.max(1, Math.round(schedule.intervalDays * easeFactor));

  const nextReviewAt = new Date(reviewedAt);
  nextReviewAt.setUTCDate(nextReviewAt.getUTCDate() + intervalDays);
  return { easeFactor, intervalDays, repetitions, nextReviewAt };
}

export function reviewScore(rating: ReviewRating) {
  return { AGAIN: 0, HARD: 0.6, GOOD: 0.85, EASY: 1 }[rating];
}
