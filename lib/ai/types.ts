import type { z } from "zod";

export type AIProviderName = "gemini" | "groq";
export type AITask =
  | "document_summary"
  | "flashcard_generation"
  | "quiz_generation"
  | "glossary_generation"
  | "learning_recommendations"
  | "complex_explanation"
  | "quick_followup"
  | "short_rephrasing"
  | "general_chat";

export interface AIProvider {
  readonly name: AIProviderName;
  generateText(prompt: string, signal?: AbortSignal): Promise<string>;
  generateStructured<T>(
    prompt: string,
    schema: z.ZodType<T>,
    signal?: AbortSignal,
  ): Promise<T>;
  streamText(prompt: string, signal?: AbortSignal): AsyncIterable<string>;
}
