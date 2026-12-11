import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { submitQuizAttemptSchema } from "@/lib/study-materials/schemas";
import { evaluateQuizAnswers } from "@/lib/study-materials/evaluate-quiz";
import { gradeOpenAnswers } from "@/lib/study-materials/grade-open-answers";
import { getAIRateLimitResponse } from "@/lib/ai/rate-limit-response";
import { recordQuizTopicProgress } from "@/lib/study-materials/progress-service";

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
          type: true,
          prompt: true,
          topic: true,
          correctAnswer: true,
          explanation: true,
        },
        orderBy: { order: "asc" },
      },
    },
  });
  if (!quiz) return NextResponse.json({ error: "Quiz not found." }, { status: 404 });
  const session = await prisma.quizSession.findFirst({
    where: {
      id: parsed.data.sessionId,
      userId: user.id,
      quizId,
      completedAt: null,
    },
  });
  if (!session) {
    return NextResponse.json(
      { error: "Quiz session is missing, already submitted, or expired." },
      { status: 409 },
    );
  }
  const submittedAt = new Date();
  if (session.expiresAt && submittedAt > session.expiresAt) {
    return NextResponse.json(
      { error: "The quiz time limit expired. Start a new attempt to continue." },
      { status: 410 },
    );
  }

  let result: ReturnType<typeof evaluateQuizAnswers>;
  try {
    result = evaluateQuizAnswers(quiz.questions, parsed.data.answers);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invalid quiz answers." },
      { status: 400 },
    );
  }

  const openAnswers = quiz.questions.some(
    (question) =>
      ["SHORT_ANSWER", "SCENARIO_BASED", "CODE_BASED", "INTERVIEW_STYLE"].includes(
        question.type,
      ) &&
      parsed.data.answers[question.id]?.trim() &&
      !result.results.find((item) => item.questionId === question.id)?.isCorrect,
  );
  let gradingProvider: "gemini" | "groq" | null = null;
  let gradingPrompt: string | null = null;
  let gradingCompletion: string | null = null;
  let gradingStartedAt: number | null = null;
  if (openAnswers) {
    const rateLimitResponse = await getAIRateLimitResponse(user.id);
    if (rateLimitResponse) return rateLimitResponse;
    try {
      gradingStartedAt = Date.now();
      const graded = await gradeOpenAnswers(quiz.questions, result.results);
      result = graded.result;
      gradingProvider = graded.provider;
      gradingPrompt = graded.prompt;
      gradingCompletion = graded.completion;
    } catch (error) {
      return NextResponse.json(
        {
          error:
            error instanceof Error
              ? `Could not grade open answers: ${error.message}`
              : "Could not grade open answers. Please retry.",
        },
        { status: 502 },
      );
    }
  }

  const durationSeconds = Math.min(
    3 * 60 * 60,
    Math.max(0, Math.floor((submittedAt.getTime() - session.startedAt.getTime()) / 1000)),
  );
  const attempt = await prisma.$transaction(async (tx) => {
    const completed = await tx.quizSession.updateMany({
      where: {
        id: session.id,
        userId: user.id,
        quizId,
        completedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gte: submittedAt } }],
      },
      data: { completedAt: submittedAt },
    });
    if (!completed.count) {
      throw new Error("The quiz session has already been submitted or expired.");
    }
    const created = await tx.quizAttempt.create({
      data: {
        quizId,
        userId: user.id,
        score: result.score,
        correctCount: result.correctCount,
        total: result.total,
        answers: parsed.data.answers,
        results: JSON.parse(JSON.stringify(result.results)),
        startedAt: session.startedAt,
        submittedAt,
      },
    });
    await recordQuizTopicProgress(
      tx,
      user.id,
      result.results.map(({ topic, isCorrect }) => ({ topic, isCorrect })),
      submittedAt,
    );
    await tx.studyActivity.create({
      data: {
        userId: user.id,
        type: "QUIZ_ATTEMPT",
        durationSeconds,
        createdAt: submittedAt,
      },
    });
    if (
      gradingProvider &&
      gradingPrompt !== null &&
      gradingCompletion !== null
    ) {
      await tx.aIUsage.create({
        data: {
          userId: user.id,
          provider: gradingProvider,
          task: "complex_explanation",
          promptChars: gradingPrompt.length,
          completionChars: gradingCompletion.length,
          latencyMs:
            gradingStartedAt === null
              ? 0
              : Date.now() - gradingStartedAt,
          createdAt: submittedAt,
        },
      });
    }
    return created;
  });
  return NextResponse.json({ attempt }, { status: 201 });
}
