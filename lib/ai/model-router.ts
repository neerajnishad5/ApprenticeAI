import type { AIProviderName, AITask } from "./types";

export function primaryProviderFor(task: AITask): AIProviderName {
  switch (task) {
    case "quick_followup":
    case "short_rephrasing":
      return "groq";
    case "document_summary":
    case "flashcard_generation":
    case "quiz_generation":
    case "glossary_generation":
    case "learning_recommendations":
    case "complex_explanation":
    case "general_chat":
      return "gemini";
  }
}

export function fallbackProviderFor(
  task: AITask,
  primary: AIProviderName,
): AIProviderName | null {
  if (
    primary === "gemini" &&
    [
      "document_summary",
      "flashcard_generation",
      "quiz_generation",
      "glossary_generation",
      "learning_recommendations",
      "complex_explanation",
    ].includes(task)
  ) {
    return "groq";
  }
  if (primary === "groq" && task === "quick_followup") return "gemini";
  return null;
}
