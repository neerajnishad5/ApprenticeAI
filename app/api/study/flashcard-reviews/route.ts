import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { flashcardReviewSchema } from "@/lib/study-materials/schemas";
import { calculateSM2 } from "@/lib/study-materials/sm2";
import { recordFlashcardTopicProgress } from "@/lib/study-materials/progress-service";

export async function GET() {
  const user = await requireCurrentUser();
  const now = new Date();
  const nextWeek = new Date(now);
  nextWeek.setUTCDate(nextWeek.getUTCDate() + 7);
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const [
    dueCount,
    dueCards,
    upcomingCards,
    reviewedToday,
    reviewedTotal,
    totalCards,
    completedCards,
  ] =
    await Promise.all([
      prisma.flashcard.count({ where: { userId: user.id, nextReviewAt: { lte: now } } }),
      prisma.flashcard.findMany({
        where: { userId: user.id, nextReviewAt: { lte: now } },
        select: {
          id: true,
          question: true,
          answer: true,
          topic: true,
          difficulty: true,
          favorite: true,
          deckId: true,
          sourceRefs: true,
          nextReviewAt: true,
          intervalDays: true,
          repetitions: true,
          easeFactor: true,
        },
        orderBy: [{ nextReviewAt: "asc" }, { updatedAt: "asc" }],
        take: 100,
      }),
      prisma.flashcard.findMany({
        where: {
          userId: user.id,
          nextReviewAt: { gt: now, lte: nextWeek },
        },
        select: { id: true, question: true, topic: true, nextReviewAt: true },
        orderBy: { nextReviewAt: "asc" },
        take: 20,
      }),
      prisma.flashcardReview.count({
        where: { userId: user.id, reviewedAt: { gte: today } },
      }),
      prisma.flashcardReview.count({ where: { userId: user.id } }),
      prisma.flashcard.count({ where: { userId: user.id } }),
      prisma.flashcard.count({
        where: { userId: user.id, lastReviewedAt: { not: null } },
      }),
    ]);

  return NextResponse.json({
    dueCount,
    dueCards,
    upcomingCards,
    reviewedToday,
    reviewedTotal,
    totalCards,
    completedCards,
    dueCardsTruncated: dueCount > dueCards.length,
  });
}

export async function POST(request: Request) {
  const user = await requireCurrentUser();
  const parsed = flashcardReviewSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid flashcard review." }, { status: 400 });
  }
  const card = await prisma.flashcard.findFirst({
    where: { id: parsed.data.cardId, userId: user.id },
  });
  if (!card) return NextResponse.json({ error: "Flashcard not found." }, { status: 404 });

  const reviewedAt = new Date();
  const schedule = calculateSM2(
    {
      easeFactor: card.easeFactor,
      intervalDays: card.intervalDays,
      repetitions: card.repetitions,
    },
    parsed.data.rating,
    reviewedAt,
  );
  const reviewStartedAt = new Date(parsed.data.reviewStartedAt);
  if (reviewStartedAt > reviewedAt) {
    return NextResponse.json({ error: "Review start time cannot be in the future." }, { status: 400 });
  }
  const durationSeconds = Math.min(
    900,
    Math.max(0, Math.floor((reviewedAt.getTime() - reviewStartedAt.getTime()) / 1000)),
  );

  const review = await prisma.$transaction(async (tx) => {
    const updated = await tx.flashcard.updateMany({
      where: { id: card.id, userId: user.id },
      data: {
        easeFactor: schedule.easeFactor,
        intervalDays: schedule.intervalDays,
        repetitions: schedule.repetitions,
        lastReviewedAt: reviewedAt,
        nextReviewAt: schedule.nextReviewAt,
      },
    });
    if (!updated.count) throw new Error("Flashcard is no longer available.");

    const created = await tx.flashcardReview.create({
      data: {
        userId: user.id,
        flashcardId: card.id,
        topic: card.topic,
        rating: parsed.data.rating,
        easeFactorBefore: card.easeFactor,
        easeFactorAfter: schedule.easeFactor,
        intervalDaysBefore: card.intervalDays,
        intervalDaysAfter: schedule.intervalDays,
        durationSeconds,
        reviewedAt,
      },
    });
    await recordFlashcardTopicProgress(
      tx,
      user.id,
      card.topic,
      parsed.data.rating,
      reviewedAt,
    );
    await tx.studyActivity.create({
      data: {
        userId: user.id,
        type: "FLASHCARD_REVIEW",
        topic: card.topic,
        durationSeconds,
        createdAt: reviewedAt,
      },
    });
    return created;
  });
  return NextResponse.json(
    { review, schedule: { ...schedule, nextReviewAt: schedule.nextReviewAt.toISOString() } },
    { status: 201 },
  );
}
