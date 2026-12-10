import { describe, expect, it } from "vitest";
import { buildTutorPrompt } from "./prompt-manager";

describe("tutor prompts", () => {
  it("labels missing document evidence as general knowledge", () => {
    const prompt = buildTutorPrompt({
      task: "complex_explanation",
      question: "What is gravity?",
      mode: "beginner",
      context: [],
      history: [],
    });

    expect(prompt).toContain("No relevant uploaded-document excerpts");
    expect(prompt).toContain("general knowledge and not found");
  });

  it("includes numbered source excerpts for grounded answers", () => {
    const prompt = buildTutorPrompt({
      task: "complex_explanation",
      question: "What does this organelle do?",
      mode: "step_by_step",
      context: [
        {
          index: 1,
          title: "Cell Biology",
          content: "Mitochondria produce ATP.",
        },
      ],
      history: [],
    });

    expect(prompt).toContain("[1] Document: Cell Biology");
    expect(prompt).toContain("Mitochondria produce ATP.");
  });
});
