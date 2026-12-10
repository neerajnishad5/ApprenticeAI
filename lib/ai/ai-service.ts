import type { z } from "zod";
import { GeminiProvider } from "./providers/gemini-provider";
import { GroqProvider } from "./providers/groq-provider";
import { fallbackProviderFor, primaryProviderFor } from "./model-router";
import type { AIProvider, AIProviderName, AITask } from "./types";

export type AIStreamEvent =
  | { type: "provider"; provider: AIProviderName }
  | { type: "delta"; text: string };

export class AIService {
  private readonly providers: Record<AIProviderName, AIProvider>;

  constructor(providers?: Record<AIProviderName, AIProvider>) {
    this.providers = providers ?? {
      gemini: new GeminiProvider(),
      groq: new GroqProvider(),
    };
  }

  async generateText(task: AITask, prompt: string, signal?: AbortSignal) {
    const primary = primaryProviderFor(task);
    try {
      return {
        provider: primary,
        text: await this.providers[primary].generateText(prompt, signal),
      };
    } catch (error) {
      const fallback = fallbackProviderFor(task, primary);
      if (!fallback || signal?.aborted) throw error;
      try {
        return {
          provider: fallback,
          text: await this.providers[fallback].generateText(prompt, signal),
        };
      } catch (fallbackError) {
        throw providerFallbackError(error, fallbackError);
      }
    }
  }

  async generateStructured<T>(
    task: AITask,
    prompt: string,
    schema: z.ZodType<T>,
    signal?: AbortSignal,
  ) {
    const primary = primaryProviderFor(task);
    try {
      return {
        provider: primary,
        value: await this.providers[primary].generateStructured(
          prompt,
          schema,
          signal,
        ),
      };
    } catch (error) {
      const fallback = fallbackProviderFor(task, primary);
      if (!fallback || signal?.aborted) throw error;
      try {
        return {
          provider: fallback,
          value: await this.providers[fallback].generateStructured(
            prompt,
            schema,
            signal,
          ),
        };
      } catch (fallbackError) {
        throw providerFallbackError(error, fallbackError);
      }
    }
  }

  async *streamText(
    task: AITask,
    prompt: string,
    signal?: AbortSignal,
  ): AsyncIterable<AIStreamEvent> {
    const primary = primaryProviderFor(task);
    const primaryStream = this.providers[primary].streamText(prompt, signal);
    let emitted = false;
    yield { type: "provider", provider: primary };
    try {
      for await (const text of primaryStream) {
        emitted = true;
        yield { type: "delta", text };
      }
    } catch (error) {
      const fallback = fallbackProviderFor(task, primary);
      if (!fallback || emitted || signal?.aborted) throw error;
      yield { type: "provider", provider: fallback };
      try {
        for await (const text of this.providers[fallback].streamText(
          prompt,
          signal,
        )) {
          yield { type: "delta", text };
        }
      } catch (fallbackError) {
        throw providerFallbackError(error, fallbackError);
      }
    }
  }
}

function providerFallbackError(primary: unknown, fallback: unknown) {
  const primaryMessage =
    primary instanceof Error ? primary.message : "Primary provider failed.";
  const fallbackMessage =
    fallback instanceof Error ? fallback.message : "Fallback provider failed.";
  return new Error(`${primaryMessage} Fallback also failed: ${fallbackMessage}`);
}

export const aiService = new AIService();
