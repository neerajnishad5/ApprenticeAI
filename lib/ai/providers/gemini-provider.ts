import type { z } from "zod";
import type { AIProvider } from "../types";
import { fetchWithRetry, withTimeout } from "./fetch-with-retry";
import { readSSE } from "./read-sse";

type GeminiChunk = {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
  }>;
};

export class GeminiProvider implements AIProvider {
  readonly name = "gemini" as const;

  private get model() {
    return process.env.GEMINI_CHAT_MODEL ?? "gemini-3.5-flash-lite";
  }

  private get apiKey() {
    const key = process.env.GEMINI_API_KEY;
    if (!key) throw new Error("GEMINI_API_KEY is not configured.");
    return key;
  }

  async generateText(prompt: string, signal?: AbortSignal) {
    const response = await fetchWithRetry(
      `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${this.apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        signal: withTimeout(signal),
      },
    );
    if (!response.ok) throw new Error(`Gemini request failed: ${response.status}`);
    const data = (await response.json()) as GeminiChunk;
    const text = data.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? "")
      .join("");
    if (!text) throw new Error("Gemini returned an empty response.");
    return text;
  }

  async generateStructured<T>(
    prompt: string,
    schema: z.ZodType<T>,
    signal?: AbortSignal,
  ) {
    return schema.parse(
      parseJsonResponse(await this.generateText(prompt, signal)),
    );
  }

  async *streamText(prompt: string, signal?: AbortSignal) {
    const response = await fetchWithRetry(
      `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:streamGenerateContent?alt=sse&key=${this.apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        signal: withTimeout(signal),
      },
    );
    if (!response.ok || !response.body) {
      throw new Error(`Gemini streaming failed: ${response.status}`);
    }

    for await (const data of readSSE(response.body)) {
      if (data === "[DONE]") continue;
      const chunk = JSON.parse(data) as GeminiChunk;
      const text = chunk.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? "")
        .join("");
      if (text) yield text;
    }
  }
}

export function parseJsonResponse<T = unknown>(text: string): T {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  return JSON.parse(cleaned) as T;
}
