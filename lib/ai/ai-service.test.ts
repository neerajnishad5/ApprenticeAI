import { describe, expect, it } from "vitest";
import { z } from "zod";
import { AIService, type AIStreamEvent } from "./ai-service";
import type { AIProvider } from "./types";

function provider(
  name: "gemini" | "groq",
  stream: () => AsyncIterable<string>,
): AIProvider {
  return {
    name,
    generateText: async () => `${name} text`,
    generateStructured: async <T>(_prompt: string, schema: z.ZodType<T>) =>
      schema.parse({ answer: name }),
    streamText: stream,
  };
}

describe("AI service fallback", () => {
  it("falls back before the primary provider emits a token", async () => {
    const gemini = provider("gemini", async function* () {
      throw new Error("primary unavailable");
    });
    const groq = provider("groq", async function* () {
      yield "fallback answer";
    });
    const service = new AIService({ gemini, groq });
    const events = [];
    for await (const event of service.streamText(
      "complex_explanation",
      "Explain this",
    )) {
      events.push(event);
    }

    expect(events).toContainEqual({ type: "provider", provider: "groq" });
    expect(events).toContainEqual({ type: "delta", text: "fallback answer" });
  });

  it("does not switch providers after partial output", async () => {
    const gemini = provider("gemini", async function* () {
      yield "partial";
      throw new Error("stream interrupted");
    });
    const groq = provider("groq", async function* () {
      yield "must not be used";
    });
    const service = new AIService({ gemini, groq });
    const events = service.streamText("complex_explanation", "Explain this");
    const received: AIStreamEvent[] = [];

    await expect(async () => {
      for await (const event of events) received.push(event);
    }).rejects.toThrow("stream interrupted");
    expect(received).toContainEqual({ type: "delta", text: "partial" });
  });

  it("validates structured output using the supplied schema", async () => {
    const gemini = provider("gemini", async function* () {});
    const groq = provider("groq", async function* () {});
    const service = new AIService({ gemini, groq });
    const schema = z.object({ answer: z.string() });

    await expect(
      service.generateStructured(
        "document_summary",
        "Return an answer",
        schema,
      ),
    ).resolves.toEqual({
      provider: "gemini",
      value: { answer: "gemini" },
    });
  });
});
