import { describe, expect, it } from "vitest";
import { updateQuizSchema } from "./schemas";

const question = {
  id: "c123456789012345678901234",
  type: "MULTIPLE_CHOICE",
  prompt: "Which value represents an empty list?",
  options: ["[]", "{}", "null"],
  correctAnswer: "[]",
  explanation: "Square brackets represent an array literal.",
  topic: "JavaScript",
  difficulty: "EASY",
};

describe("quiz update validation", () => {
  it("accepts a valid title and editable question set", () => {
    expect(
      updateQuizSchema.safeParse({ title: " Arrays ", questions: [question] }),
    ).toMatchObject({
      success: true,
      data: { title: "Arrays", questions: [{ prompt: question.prompt }] },
    });
  });

  it("rejects duplicate question IDs and answers outside the options", () => {
    expect(
      updateQuizSchema.safeParse({
        questions: [question, question],
      }).success,
    ).toBe(false);
    expect(
      updateQuizSchema.safeParse({
        questions: [{ ...question, correctAnswer: "undefined" }],
      }).success,
    ).toBe(false);
  });
});
