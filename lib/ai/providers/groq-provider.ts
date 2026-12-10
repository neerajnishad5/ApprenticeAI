import type { z } from "zod";
import type { AIProvider } from "../types";
import { parseJsonResponse } from "./gemini-provider";
import { fetchWithRetry, withTimeout } from "./fetch-with-retry";
import { readSSE } from "./read-sse";

type GroqResponse = {
  choices?: Array<{ message?: { content?: string | null } }>;
};

export class GroqProvider implements AIProvider {
  readonly name = "groq" as const;

  private get model() {
    return process.env.GROQ_CHAT_MODEL ?? "openai/gpt-oss-20b";
  }

  private get apiKey() {
    const key = process.env.GROQ_API_KEY;
    if (!key) throw new Error("GROQ_API_KEY is not configured.");
    return key;
  }

  async generateText(prompt: string, signal?: AbortSignal) {
    const response = await fetchWithRetry(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: this.model,
          messages: [{ role: "user", content: prompt }],
        }),
        signal: withTimeout(signal),
      },
    );
    if (!response.ok) throw new Error(`Groq request failed: ${response.status}`);
    const data = (await response.json()) as GroqResponse;
    const text = data.choices?.[0]?.message?.content;
    if (!text) throw new Error("Groq returned an empty response.");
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
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: this.model,
          stream: true,
          messages: [{ role: "user", content: prompt }],
        }),
        signal: withTimeout(signal),
      },
    );
    if (!response.ok || !response.body) {
      throw new Error(`Groq streaming failed: ${response.status}`);
    }

    for await (const data of readSSE(response.body)) {
      if (data === "[DONE]") continue;
      const chunk = JSON.parse(data) as {
        choices?: Array<{ delta?: { content?: string } }>;
      };
      const text = chunk.choices?.[0]?.delta?.content;
      if (text) yield text;
    }
  }
}
