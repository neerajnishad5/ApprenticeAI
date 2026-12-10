import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { chatRequestSchema } from "@/lib/ai/chat-schemas";
import { aiService } from "@/lib/ai/ai-service";
import { buildTutorPrompt } from "@/lib/ai/prompt-manager";
import { retrieveRelevantChunks } from "@/lib/ai/retrieval";
import { trackAIUsage } from "@/lib/ai/usage-tracker";
import { getAIRateLimitResponse } from "@/lib/ai/rate-limit-response";
import type { AIProviderName } from "@/lib/ai/types";

export async function POST(request: Request) {
  const user = await requireCurrentUser();
  const parsed = chatRequestSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid tutor request.", issues: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const rateLimitResponse = await getAIRateLimitResponse(user.id);
  if (rateLimitResponse) return rateLimitResponse;

  const input = parsed.data;
  let conversationId = input.conversationId;
  if (conversationId) {
    const owned = await prisma.conversation.findFirst({
      where: { id: conversationId, userId: user.id },
      select: { id: true },
    });
    if (!owned) {
      return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
    }
  } else {
    const conversation = await prisma.conversation.create({
      data: { userId: user.id, title: input.message.slice(0, 80) },
      select: { id: true },
    });
    conversationId = conversation.id;
  }

  if (!conversationId) {
    return NextResponse.json({ error: "Conversation could not be created." }, { status: 500 });
  }

  let question = input.message;
  let documentIds = input.documentIds;
  let searchAll = input.searchAll;
  let mode = input.mode;
  let task = input.task;
  let currentUserMessageId: string | null = null;

  if (input.regenerate) {
    const lastUserMessage = await prisma.chatMessage.findFirst({
      where: { conversationId, role: "USER" },
      orderBy: { createdAt: "desc" },
    });
    if (!lastUserMessage) {
      return NextResponse.json({ error: "No message to regenerate." }, { status: 400 });
    }
    question = lastUserMessage.content;
    currentUserMessageId = lastUserMessage.id;
    const metadata = lastUserMessage.metadata as {
      documentIds?: string[];
      searchAll?: boolean;
      mode?: typeof mode;
      task?: typeof task;
    } | null;
    documentIds = metadata?.documentIds ?? [];
    searchAll = metadata?.searchAll ?? true;
    mode = metadata?.mode ?? mode;
    task = metadata?.task ?? task;
    await prisma.chatMessage.deleteMany({
      where: {
        conversationId,
        role: "ASSISTANT",
        createdAt: { gt: lastUserMessage.createdAt },
      },
    });
  } else {
    const userMessage = await prisma.chatMessage.create({
      data: {
        conversationId,
        role: "USER",
        content: question,
        metadata: { documentIds, searchAll, mode, task },
      },
      select: { id: true },
    });
    currentUserMessageId = userMessage.id;
    await prisma.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });
    const currentTitle = await prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { title: true, messages: { select: { id: true } } },
    });
    if (currentTitle?.messages.length === 1 && currentTitle.title === "New conversation") {
      await prisma.conversation.update({
        where: { id: conversationId },
        data: { title: question.slice(0, 80) },
      });
    }
  }

  let sources;
  try {
    sources = await retrieveRelevantChunks({
      userId: user.id,
      question,
      documentIds,
      searchAll,
      limit: 6,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Document retrieval failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const history = await prisma.chatMessage.findMany({
    where: { conversationId },
    orderBy: { createdAt: "desc" },
    take: 13,
    select: { id: true, role: true, content: true },
  });
  const prompt = buildTutorPrompt({
    task,
    question,
    mode,
    context: sources.map((source, index) => ({
      index: index + 1,
      title: source.title,
      content: source.content,
    })),
    history: history
      .reverse()
      .filter((message) => message.id !== currentUserMessageId)
      .slice(-12)
      .map((message) => ({
        role: message.role === "USER" ? "user" : "assistant",
        content: message.content,
      })),
  });
  const citations = sources.map((source, index) => ({
    citationIndex: index + 1,
    documentId: source.documentId,
    title: source.title,
    chunkIndex: source.chunkIndex,
    excerpt: source.content.slice(0, 260),
    similarity: source.similarity,
  }));
  const abortController = new AbortController();
  let clientCanceled = false;
  request.signal.addEventListener("abort", () => abortController.abort(), {
    once: true,
  });

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const encoder = new TextEncoder();
      let completion = "";
      let provider: AIProviderName = "gemini";
      let persistedAssistant = false;
      const startedAt = Date.now();
      const send = (event: unknown) =>
        !clientCanceled &&
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));

      void (async () => {
        let assistantMessageId: string | null = null;
        try {
          send({ type: "conversation", conversationId });
          send({ type: "sources", sources: citations });

          for await (const event of aiService.streamText(
            task,
            prompt,
            abortController.signal,
          )) {
            if (event.type === "provider") {
              provider = event.provider;
              send({ type: "provider", provider });
            } else {
              completion += event.text;
              send({ type: "delta", text: event.text });
            }
          }

          if (completion) {
            const assistantMessage = await prisma.chatMessage.create({
              data: {
                conversationId,
                role: "ASSISTANT",
                content: completion,
                provider,
                citations,
              },
              select: { id: true },
            });
            assistantMessageId = assistantMessage.id;
            persistedAssistant = true;
            await trackAIUsage({
              userId: user.id,
              conversationId,
              provider,
              task,
              prompt,
              completion,
              latencyMs: Date.now() - startedAt,
            });
          }
          await prisma.conversation.update({
            where: { id: conversationId },
            data: { updatedAt: new Date() },
          });
          send({ type: "done", messageId: assistantMessageId });
        } catch (error) {
          if (completion && !persistedAssistant) {
            await prisma.chatMessage.create({
              data: {
                conversationId,
                role: "ASSISTANT",
                content: completion,
                provider,
                citations,
              },
            });
          }
          send({
            type: "error",
            error: error instanceof Error ? error.message : "AI response failed.",
          });
        } finally {
          if (!clientCanceled) controller.close();
        }
      })();
    },
    cancel() {
      clientCanceled = true;
      abortController.abort();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
