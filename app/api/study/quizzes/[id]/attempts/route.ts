import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { submitQuizAttemptSchema } from "@/lib/study-materials/schemas";
import { evaluateQuizAnswers } from "@/lib/study-materials/evaluate-quiz";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const user = await requireCurrentUser();
  const { id: quizId } = await context.params;
  const quiz = await prisma.quiz.findFirst({
    where: { id: quizId, userId: user.id },
    select: { id: true },
  });
  if (!quiz) return NextResponse.json({ error: "Quiz not found." }, { status: 404 });

  const attempts = await prisma.quizAttempt.findMany({
    where: { quizId, userId: user.id },
    orderBy: { submittedAt: "desc" },
  });
  return NextResponse.json({ attempts });
}

export async function POST(request: Request, context: RouteContext) {
  const user = await requireCurrentUser();
  const { id: quizId } = await context.params;
  const parsed = submitQuizAttemptSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid quiz submission." }, { status: 400 });
  }
  const quiz = await prisma.quiz.findFirst({
    where: { id: quizId, userId: user.id },
    select: {
      id: true,
      questions: {
        select: {
          id: true,
          prompt: true,
          correctAnswer: true,
          explanation: true,
        },
        orderBy: { order: "asc" },
      },
    },
  });
  if (!quiz) return NextResponse.json({ error: "Quiz not found." }, { status: 404 });
  const startedAt = new Date(parsed.data.startedAt);
  if (startedAt.getTime() > Date.now() + 30_000) {
    return NextResponse.json({ error: "Quiz start time cannot be in the future." }, { status: 400 });
  }

  let result;
  try {
    result = evaluateQuizAnswers(quiz.questions, parsed.data.answers);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invalid quiz answers." },
      { status: 400 },
    );
  }
  const attempt = await prisma.quizAttempt.create({
    data: {
      quizId,
      userId: user.id,
      score: result.score,
      total: result.total,
      answers: parsed.data.answers,
      results: result.results,
      startedAt,
    },
  });
  return NextResponse.json({ attempt }, { status: 201 });
}
