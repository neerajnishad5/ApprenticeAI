import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const user = await requireCurrentUser();
  const { id } = await context.params;
  const quiz = await prisma.quiz.findFirst({
    where: { id, userId: user.id },
    select: {
      id: true,
      title: true,
      questions: {
        select: {
          id: true,
          type: true,
          prompt: true,
          options: true,
          correctAnswer: true,
          explanation: true,
          topic: true,
          difficulty: true,
        },
        orderBy: { order: "asc" },
      },
    },
  });
  if (!quiz) return NextResponse.json({ error: "Quiz not found." }, { status: 404 });
  return NextResponse.json({
    quiz: {
      ...quiz,
      questions: quiz.questions.map((question) => ({
        ...question,
        options: Array.isArray(question.options)
          ? question.options.filter((option): option is string => typeof option === "string")
          : [],
      })),
    },
  });
}
