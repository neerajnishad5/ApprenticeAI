import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { getAIRateLimitResponse } from "@/lib/ai/rate-limit-response";
import { prisma } from "@/lib/prisma";
import { createStudyGenerationJob } from "@/lib/study-materials/enqueue";
import { quizGenerateSchema } from "@/lib/study-materials/schemas";

export async function GET() {
  const user = await requireCurrentUser();
  const quizzes = await prisma.quiz.findMany({
    where: { userId: user.id },
    select: {
      id: true,
      title: true,
      difficulty: true,
      topic: true,
      timeLimitSeconds: true,
      createdAt: true,
      _count: { select: { questions: true, attempts: true } },
      attempts: {
        select: { id: true, score: true, correctCount: true, total: true, submittedAt: true },
        orderBy: { submittedAt: "desc" },
        take: 1,
      },
    },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ quizzes });
}

export async function POST(request: Request) {
  const user = await requireCurrentUser();
  const rateLimitResponse = await getAIRateLimitResponse(user.id);
  if (rateLimitResponse) return rateLimitResponse;
  const parsed = quizGenerateSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid quiz generation request." }, { status: 400 });
  }

  try {
    const job = await createStudyGenerationJob({
      userId: user.id,
      type: "QUIZ",
      input: parsed.data,
    });
    return NextResponse.json(
      { jobId: job.id, status: job.status },
      { status: 202 },
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to queue generation." },
      { status: 503 },
    );
  }
}
