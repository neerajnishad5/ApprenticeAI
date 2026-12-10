import { describe, expect, it } from "vitest";
import { evaluateQuizAnswers } from "./evaluate-quiz";

const questions = [
  {
    id: "question-1",
    type: "MULTIPLE_CHOICE",
    prompt: "What do mitochondria produce?",
    correctAnswer: "ATP",
    explanation: "Mitochondria produce ATP through cellular respiration.",
    sourceRefs: [],
  },
  {
    id: "question-2",
    type: "SHORT_ANSWER",
    prompt: "Which organelle produces ATP?",
    correctAnswer: "Mitochondria",
    explanation: "Mitochondria generate most of the cell's ATP.",
    sourceRefs: [],
  },
];

describe("quiz answer evaluation", () => {
  it("scores normalized answers and treats unanswered questions as incorrect", () => {
    expect(
      evaluateQuizAnswers(questions, {
        "question-1": "  atp ",
      }),
    ).toMatchObject({ score: 50, total: 2 });
  });

  it("rejects answer IDs that do not belong to the quiz", () => {
    expect(() =>
      evaluateQuizAnswers(questions, { "other-question": "ATP" }),
    ).toThrow("Answers include questions that do not belong to this quiz.");
  });
});
