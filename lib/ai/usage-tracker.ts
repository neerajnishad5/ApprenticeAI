import { prisma } from "@/lib/prisma";
import type { AIProviderName, AITask } from "./types";

export async function trackAIUsage(input: {
  userId: string;
  conversationId?: string;
  provider: AIProviderName;
  task: AITask;
  prompt: string;
  completion: string;
  latencyMs: number;
}) {
  await prisma.aIUsage.create({
    data: {
      userId: input.userId,
      conversationId: input.conversationId,
      provider: input.provider,
      task: input.task,
      promptChars: input.prompt.length,
      completionChars: input.completion.length,
      latencyMs: input.latencyMs,
    },
  });
}
