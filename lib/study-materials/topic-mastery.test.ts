import { describe, expect, it } from "vitest";
import { deriveTopicMastery, normalizeTopicKey } from "./topic-mastery";

describe("topic mastery", () => {
  it("does not label a topic weak before five evidence events", () => {
    expect(
      deriveTopicMastery({
        totalQuestionsAttempted: 2,
        correctAnswers: 0,
        incorrectAnswers: 2,
        flashcardsReviewed: 2,
        flashcardsAgain: 2,
        flashcardScoreTotal: 0,
      }),
    ).toMatchObject({ totalEvents: 4, confidenceLevel: "LOW", isWeak: false });
  });

  it("marks well-evidenced low mastery as weak and strong mastery as not weak", () => {
    expect(
      deriveTopicMastery({
        totalQuestionsAttempted: 5,
        correctAnswers: 2,
        incorrectAnswers: 3,
        flashcardsReviewed: 0,
        flashcardsAgain: 0,
        flashcardScoreTotal: 0,
      }),
    ).toMatchObject({ masteryScore: 40, confidenceLevel: "MEDIUM", isWeak: true });
    expect(
      deriveTopicMastery({
        totalQuestionsAttempted: 5,
        correctAnswers: 4,
        incorrectAnswers: 1,
        flashcardsReviewed: 0,
        flashcardsAgain: 0,
        flashcardScoreTotal: 0,
      }).isWeak,
    ).toBe(false);
  });

  it("normalizes topic keys for case and punctuation", () => {
    expect(normalizeTopicKey("  Async JavaScript: Promises! ")).toBe(
      "async javascript promises",
    );
  });
});
