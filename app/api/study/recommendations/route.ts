import { NextResponse } from "next/server";
import { z } from "zod";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { aiService } from "@/lib/ai/ai-service";
import { getAIRateLimitResponse } from "@/lib/ai/rate-limit-response";
import { prisma } from "@/lib/prisma";
import { buildLearningRecommendations } from "@/lib/study-materials/recommendations";
import { getTopicSourceDocuments } from "@/lib/study-materials/topic-sources";

const generatedRecommendationsSchema = z.object({
  recommendations: z
    .array(
      z.object({
        id: z.string().min(1).max(200),
        title: z.string().trim().min(4).max(120),
        detail: z.string().trim().min(10).max(400),
      }),
    )
    .min(1)
    .max(3),
});

export async function POST() {
  const user = await requireCurrentUser();
  const rateLimitResponse = await getAIRateLimitResponse(user.id);
  if (rateLimitResponse) return rateLimitResponse;
  const now = new Date();
  const [
    topics,
    dueCards,
    documents,
    attempts,
  ] = await Promise.all([
    prisma.topicProgress.findMany({ where: { userId: user.id } }),
    prisma.flashcard.count({
      where: { userId: user.id, nextReviewAt: { lte: now } },
    }),
    prisma.document.findMany({
      where: { userId: user.id, status: "PROCESSED" },
      select: { id: true },
      orderBy: { updatedAt: "desc" },
      take: 12,
    }),
    prisma.quizAttempt.findMany({
      where: { userId: user.id },
      select: { correctCount: true, total: true },
      orderBy: { submittedAt: "desc" },
      take: 10,
    }),
  ]);
  const averageAccuracy = (set: typeof attempts) => {
    const total = set.reduce((sum, attempt) => sum + attempt.total, 0);
    if (!total) return null;
    return Math.round(
      (set.reduce((sum, attempt) => sum + attempt.correctCount, 0) / total) *
        100,
    );
  };
  const topicDocumentIds = await getTopicSourceDocuments(
    user.id,
    topics.map((topic) => topic.topic),
  );
  const candidates = buildLearningRecommendations({
    topics,
    dueCards,
    documentIds: documents.map((document) => document.id),
    topicDocumentIds,
    recentQuizAccuracy: averageAccuracy(attempts.slice(0, 5)),
    previousQuizAccuracy:
      attempts.length >= 10 ? averageAccuracy(attempts.slice(5, 10)) : null,
    now,
  });
  if (!candidates.length) return NextResponse.json({ recommendations: [] });

  const prompt = [
    "Personalize the next-step recommendations using only the supplied learning evidence and candidate actions.",
    "Do not invent learner history, statistics, topics, resources, or URLs. Return IDs exactly as supplied and choose no more than three candidates.",
    "Make the title actionable and the detail concise, supportive, and grounded in the facts. Return only JSON matching the schema.",
    `CANDIDATES:\n${JSON.stringify(candidates)}`,
  ].join("\n\n");
  const startedAt = Date.now();
  try {
    const generated = await aiService.generateStructured(
      "learning_recommendations",
      prompt,
      generatedRecommendationsSchema,
    );
    const allowed = new Map(candidates.map((candidate) => [candidate.id, candidate]));
    const seen = new Set<string>();
    for (const recommendation of generated.value.recommendations) {
      if (!allowed.has(recommendation.id) || seen.has(recommendation.id)) {
        return NextResponse.json(
          { error: "AI returned an unsupported recommendation." },
          { status: 502 },
        );
      }
      seen.add(recommendation.id);
    }
    const recommendations = generated.value.recommendations.map((recommendation) => {
      const candidate = allowed.get(recommendation.id);
      if (!candidate) throw new Error("AI returned an unsupported recommendation.");
      return {
        ...recommendation,
        href: candidate.href,
        priority: candidate.priority,
      };
    });
    await prisma.aIUsage.create({
      data: {
        userId: user.id,
        provider: generated.provider,
        task: "learning_recommendations",
        promptChars: prompt.length,
        completionChars: JSON.stringify(generated.value).length,
        latencyMs: Date.now() - startedAt,
      },
    });
    return NextResponse.json({ recommendations });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to generate learning recommendations.",
      },
      { status: 502 },
    );
  }
}
