import { describe, expect, it } from "vitest";
import { buildLearningRecommendations } from "./recommendations";

describe("personalized learning recommendations", () => {
  it("recommends specific activities for due cards and sufficiently weak topics", () => {
    const recommendations = buildLearningRecommendations({
      dueCards: 3,
      documentIds: ["doc-one"],
      recentQuizAccuracy: null,
      previousQuizAccuracy: null,
      topics: [
        {
          topic: "Promises",
          totalQuestionsAttempted: 4,
          correctAnswers: 1,
          incorrectAnswers: 3,
          flashcardsReviewed: 2,
          flashcardsAgain: 1,
          flashcardScoreTotal: 0.6,
          lastStudiedAt: new Date("2026-12-10T00:00:00Z"),
        },
      ],
      now: new Date("2026-12-11T00:00:00Z"),
    });
    expect(recommendations.map((item) => item.id)).toContain("due-flashcards");
    expect(recommendations.map((item) => item.id)).toContain("weak-Promises");
    expect(recommendations.find((item) => item.id === "weak-Promises")?.href).toContain(
      "documentIds=doc-one",
    );
  });

  it("avoids weak-topic labels when evidence is insufficient", () => {
    const recommendations = buildLearningRecommendations({
      dueCards: 0,
      documentIds: [],
      recentQuizAccuracy: null,
      previousQuizAccuracy: null,
      topics: [
        {
          topic: "Closures",
          totalQuestionsAttempted: 1,
          correctAnswers: 0,
          incorrectAnswers: 1,
          flashcardsReviewed: 1,
          flashcardsAgain: 1,
          flashcardScoreTotal: 0,
          lastStudiedAt: new Date("2026-12-11T00:00:00Z"),
        },
      ],
      now: new Date("2026-12-11T00:00:00Z"),
    });
    expect(recommendations.some((item) => item.id.startsWith("weak-"))).toBe(false);
    expect(recommendations.some((item) => item.id === "build-baseline")).toBe(true);
  });
});
