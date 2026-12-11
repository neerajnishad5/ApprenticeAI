import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { buildWeeklyActivity, calculateStreaks, type ActivityDay } from "@/lib/study-materials/analytics";
import { deriveTopicMastery } from "@/lib/study-materials/topic-mastery";
import { buildLearningRecommendations } from "@/lib/study-materials/recommendations";
import { getTopicSourceDocuments } from "@/lib/study-materials/topic-sources";

type ActivityRow = ActivityDay;

export async function GET() {
  const user = await requireCurrentUser();
  const now = new Date();
  const today = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const activityStart = new Date(today);
  activityStart.setUTCDate(activityStart.getUTCDate() - 370);
  const upcomingLimit = new Date(now);
  upcomingLimit.setUTCDate(upcomingLimit.getUTCDate() + 7);
  const revisionWindow = new Date(now);
  revisionWindow.setUTCDate(revisionWindow.getUTCDate() - 30);

  const [
    activityRows,
    topics,
    attempts,
    dueCards,
    upcomingCards,
    reviewedToday,
    totalCards,
    completedCards,
    cardsNeedingRevision,
    sourceDocuments,
  ] = await Promise.all([
    prisma.$queryRaw<ActivityRow[]>(Prisma.sql`
      SELECT
        TO_CHAR("createdAt", 'YYYY-MM-DD') AS "day",
        COALESCE(SUM("durationSeconds"), 0)::float8 AS "seconds",
        COUNT(*)::int AS "activityCount",
        COUNT(*) FILTER (WHERE "type" = 'FLASHCARD_REVIEW'::"StudyActivityType")::int AS "flashcardsReviewed",
        COUNT(*) FILTER (WHERE "type" = 'QUIZ_ATTEMPT'::"StudyActivityType")::int AS "quizzesTaken"
      FROM "StudyActivity"
      WHERE "userId" = ${user.id} AND "createdAt" >= ${activityStart}
      GROUP BY TO_CHAR("createdAt", 'YYYY-MM-DD')
      ORDER BY "day" ASC
    `),
    prisma.topicProgress.findMany({
      where: { userId: user.id },
      orderBy: [{ masteryScore: "asc" }, { lastStudiedAt: "desc" }],
    }),
    prisma.quizAttempt.findMany({
      where: { userId: user.id },
      select: {
        id: true,
        score: true,
        correctCount: true,
        total: true,
        submittedAt: true,
      },
      orderBy: { submittedAt: "desc" },
      take: 10,
    }),
    prisma.flashcard.count({
      where: { userId: user.id, nextReviewAt: { lte: now } },
    }),
    prisma.flashcard.count({
      where: {
        userId: user.id,
        nextReviewAt: { gt: now, lte: upcomingLimit },
      },
    }),
    prisma.flashcardReview.count({
      where: { userId: user.id, reviewedAt: { gte: today } },
    }),
    prisma.flashcard.count({ where: { userId: user.id } }),
    prisma.flashcard.count({
      where: { userId: user.id, lastReviewedAt: { not: null } },
    }),
    prisma.flashcardReview.count({
      where: {
        userId: user.id,
        rating: "AGAIN",
        reviewedAt: { gte: revisionWindow },
      },
    }),
    prisma.document.findMany({
      where: { userId: user.id, status: "PROCESSED" },
      select: { id: true },
      orderBy: { updatedAt: "desc" },
      take: 12,
    }),
  ]);

  const weeklyActivity = buildWeeklyActivity(activityRows, now);
  const streaks = calculateStreaks(
    activityRows.map((activity) => activity.day),
    now,
  );
  const accuracy = (attempt: { score: number }) => attempt.score;
  const trend = [...attempts]
    .reverse()
    .map((attempt, index) => ({
      attempt: index + 1,
      date: attempt.submittedAt.toISOString(),
      accuracy: accuracy(attempt),
    }));
  const recentAttempts = attempts.slice(0, 5);
  const previousAttempts = attempts.slice(5, 10);
  const averageAccuracy = (
    set: typeof attempts,
  ): number | null => {
    if (!set.length) return null;
    const total = set.reduce((sum, attempt) => sum + attempt.total, 0);
    if (!total) return null;
    const correct = set.reduce((sum, attempt) => sum + attempt.correctCount, 0);
    return Math.round((correct / total) * 100);
  };
  const recentQuizAccuracy = averageAccuracy(recentAttempts);
  const previousQuizAccuracy =
    previousAttempts.length === 5 ? averageAccuracy(previousAttempts) : null;

  const topicSummary = topics.map((topic) => {
    const mastery = deriveTopicMastery(topic);
    return {
      id: topic.id,
      topic: topic.topic,
      totalQuestionsAttempted: topic.totalQuestionsAttempted,
      correctAnswers: topic.correctAnswers,
      incorrectAnswers: topic.incorrectAnswers,
      flashcardsReviewed: topic.flashcardsReviewed,
      flashcardsAgain: topic.flashcardsAgain,
      lastStudiedAt: topic.lastStudiedAt,
      masteryScore: mastery.masteryScore,
      confidenceLevel: mastery.confidenceLevel,
      evidenceCount: mastery.totalEvents,
      isWeak: mastery.isWeak,
    };
  });
  const topicDocumentIds = await getTopicSourceDocuments(
    user.id,
    topics.map((topic) => topic.topic),
  );
  const recommendations = buildLearningRecommendations({
    topics,
    dueCards,
    documentIds: sourceDocuments.map((document) => document.id),
    topicDocumentIds,
    recentQuizAccuracy,
    previousQuizAccuracy,
    now,
  });

  return NextResponse.json({
    generatedAt: now.toISOString(),
    timezone: "UTC",
    overview: {
      currentStreak: streaks.currentStreak,
      longestStreak: streaks.longestStreak,
      minutesThisWeek: weeklyActivity.reduce((sum, day) => sum + day.minutes, 0),
      activityDaysThisWeek: weeklyActivity.filter((day) => day.activities > 0).length,
      dueCards,
      upcomingCards,
      reviewedToday,
      totalCards,
      completedCards,
      cardsNeedingRevision,
      quizAccuracy: recentQuizAccuracy,
      quizAttempts: attempts.length,
    },
    weeklyActivity,
    quizTrend: trend,
    topics: topicSummary,
    recommendations,
  });
}
