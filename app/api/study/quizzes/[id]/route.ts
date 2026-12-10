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
        select: { id: true, score: true, total: true, submittedAt: true },
        orderBy: { submittedAt: "desc" },
      },
    },
  });
  if (!quiz) return NextResponse.json({ error: "Quiz not found." }, { status: 404 });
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
