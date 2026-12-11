import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { updateQuizSchema } from "@/lib/study-materials/schemas";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const user = await requireCurrentUser();
  const { id } = await context.params;
  const quiz = await prisma.quiz.findFirst({
    where: { id, userId: user.id },
    select: {
      id: true,
      title: true,
      difficulty: true,
      topic: true,
      timeLimitSeconds: true,
      createdAt: true,
      questions: {
        select: {
          id: true,
          order: true,
          type: true,
          prompt: true,
          options: true,
          topic: true,
          difficulty: true,
          sourceRefs: true,
        },
        orderBy: { order: "asc" },
      },
      attempts: {
        where: { userId: user.id },
        select: {
          id: true,
          score: true,
          correctCount: true,
          total: true,
          submittedAt: true,
        },
        orderBy: { submittedAt: "desc" },
      },
    },
  });
  if (!quiz) return NextResponse.json({ error: "Quiz not found." }, { status: 404 });
  const startedAt = new Date();
  const expiresAt = new Date(
    startedAt.getTime() +
      (quiz.timeLimitSeconds ?? 3 * 60 * 60) * 1000,
  );
  const session = await prisma.quizSession.create({
    data: {
      userId: user.id,
      quizId: quiz.id,
      startedAt,
      expiresAt,
    },
    select: { id: true },
  });
  return NextResponse.json({
    quiz: {
      ...quiz,
      sessionId: session.id,
      startedAt: startedAt.toISOString(),
      expiresAt: expiresAt?.toISOString() ?? null,
    },
  });
}

export async function PATCH(request: Request, context: RouteContext) {
  const user = await requireCurrentUser();
  const { id } = await context.params;
  const parsed = updateQuizSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid quiz update." }, { status: 400 });
  }
  const existing = await prisma.quiz.findFirst({
    where: { id, userId: user.id },
    select: { id: true, questions: { select: { id: true } } },
  });
  if (!existing) return NextResponse.json({ error: "Quiz not found." }, { status: 404 });

  if (parsed.data.questions) {
    const existingIds = new Set(existing.questions.map((question) => question.id));
    const submittedIds = new Set(parsed.data.questions.map((question) => question.id));
    if (
      submittedIds.size !== existingIds.size ||
      [...submittedIds].some((questionId) => !existingIds.has(questionId))
    ) {
      return NextResponse.json(
        { error: "Quiz updates must include its existing questions only." },
        { status: 400 },
      );
    }
  }

  await prisma.$transaction(async (tx) => {
    if (parsed.data.title !== undefined) {
      await tx.quiz.updateMany({
        where: { id, userId: user.id },
        data: { title: parsed.data.title },
      });
    }
    if (parsed.data.questions) {
      for (const question of parsed.data.questions) {
        await tx.quizQuestion.updateMany({
          where: { id: question.id, quizId: id },
          data: {
            type: question.type,
            prompt: question.prompt,
            options: question.options,
            correctAnswer: question.correctAnswer,
            explanation: question.explanation,
            topic: question.topic,
            difficulty: question.difficulty,
          },
        });
      }
    }
    await tx.quizSession.updateMany({
      where: { userId: user.id, quizId: id, completedAt: null },
      data: { completedAt: new Date() },
    });
  });

  const quiz = await prisma.quiz.findFirst({
    where: { id, userId: user.id },
    select: {
      id: true,
      title: true,
      questions: {
        select: {
          id: true,
          order: true,
          type: true,
          prompt: true,
          options: true,
          topic: true,
          difficulty: true,
          sourceRefs: true,
        },
        orderBy: { order: "asc" },
      },
    },
  });
  return NextResponse.json({ quiz });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const user = await requireCurrentUser();
  const { id } = await context.params;
  const deleted = await prisma.quiz.deleteMany({ where: { id, userId: user.id } });
  if (!deleted.count) {
    return NextResponse.json({ error: "Quiz not found." }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}
