import type { Prisma } from "@prisma/client";
import { normalizeTopicKey, deriveTopicMastery } from "./topic-mastery";
import { reviewScore, type ReviewRating } from "./sm2";

type Transaction = Prisma.TransactionClient;

export async function recordQuizTopicProgress(
  tx: Transaction,
  userId: string,
  answers: Array<{ topic: string; isCorrect: boolean }>,
  studiedAt: Date,
) {
  const grouped = new Map<string, { topic: string; correct: number; incorrect: number }>();
  for (const answer of answers) {
    const topicKey = normalizeTopicKey(answer.topic);
    const current = grouped.get(topicKey) ?? {
      topic: answer.topic.trim(),
      correct: 0,
      incorrect: 0,
    };
    if (answer.isCorrect) current.correct += 1;
    else current.incorrect += 1;
    grouped.set(topicKey, current);
  }

  for (const [topicKey, delta] of grouped) {
    const current = await tx.topicProgress.findUnique({
      where: { userId_topicKey: { userId, topicKey } },
    });
    const totals = {
      totalQuestionsAttempted: (current?.totalQuestionsAttempted ?? 0) +
        delta.correct +
        delta.incorrect,
      correctAnswers: (current?.correctAnswers ?? 0) + delta.correct,
      incorrectAnswers: (current?.incorrectAnswers ?? 0) + delta.incorrect,
      flashcardsReviewed: current?.flashcardsReviewed ?? 0,
      flashcardsAgain: current?.flashcardsAgain ?? 0,
      flashcardScoreTotal: current?.flashcardScoreTotal ?? 0,
    };
    const mastery = deriveTopicMastery(totals);
    await tx.topicProgress.upsert({
      where: { userId_topicKey: { userId, topicKey } },
      create: {
        userId,
        topicKey,
        topic: delta.topic,
        ...totals,
        masteryScore: mastery.masteryScore,
        confidenceLevel: mastery.confidenceLevel,
        lastStudiedAt: studiedAt,
      },
      update: {
        ...totals,
        masteryScore: mastery.masteryScore,
        confidenceLevel: mastery.confidenceLevel,
        lastStudiedAt: studiedAt,
      },
    });
  }
}

export async function recordFlashcardTopicProgress(
  tx: Transaction,
  userId: string,
  topic: string,
  rating: ReviewRating,
  studiedAt: Date,
) {
  const topicKey = normalizeTopicKey(topic);
  const current = await tx.topicProgress.findUnique({
    where: { userId_topicKey: { userId, topicKey } },
  });
  const totals = {
    totalQuestionsAttempted: current?.totalQuestionsAttempted ?? 0,
    correctAnswers: current?.correctAnswers ?? 0,
    incorrectAnswers: current?.incorrectAnswers ?? 0,
    flashcardsReviewed: (current?.flashcardsReviewed ?? 0) + 1,
    flashcardsAgain:
      (current?.flashcardsAgain ?? 0) + (rating === "AGAIN" ? 1 : 0),
    flashcardScoreTotal:
      (current?.flashcardScoreTotal ?? 0) + reviewScore(rating),
  };
  const mastery = deriveTopicMastery(totals);
  await tx.topicProgress.upsert({
    where: { userId_topicKey: { userId, topicKey } },
    create: {
      userId,
      topicKey,
      topic: topic.trim(),
      ...totals,
      masteryScore: mastery.masteryScore,
      confidenceLevel: mastery.confidenceLevel,
      lastStudiedAt: studiedAt,
    },
    update: {
      ...totals,
      masteryScore: mastery.masteryScore,
      confidenceLevel: mastery.confidenceLevel,
      lastStudiedAt: studiedAt,
    },
  });
}
