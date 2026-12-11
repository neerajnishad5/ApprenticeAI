import { describe, expect, it } from "vitest";
import { fallbackProviderFor, primaryProviderFor } from "./model-router";

describe("AI model routing", () => {
  it("uses Groq for quick interactions and Gemini for study content", () => {
    expect(primaryProviderFor("quick_followup")).toBe("groq");
    expect(primaryProviderFor("short_rephrasing")).toBe("groq");
    expect(primaryProviderFor("document_summary")).toBe("gemini");
    expect(primaryProviderFor("quiz_generation")).toBe("gemini");
    expect(primaryProviderFor("learning_recommendations")).toBe("gemini");
  });

  it("limits fallback to explicitly compatible tasks", () => {
    expect(fallbackProviderFor("complex_explanation", "gemini")).toBe("groq");
    expect(fallbackProviderFor("document_summary", "gemini")).toBe("groq");
    expect(fallbackProviderFor("general_chat", "gemini")).toBeNull();
    expect(fallbackProviderFor("learning_recommendations", "gemini")).toBe("groq");
  });
});
