import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { getAIRateLimitResponse } from "@/lib/ai/rate-limit-response";
import { createStudyGenerationJob } from "@/lib/study-materials/enqueue";
import { flashcardGenerateSchema } from "@/lib/study-materials/schemas";

export async function POST(request: Request) {
  const user = await requireCurrentUser();
  const rateLimitResponse = await getAIRateLimitResponse(user.id);
  if (rateLimitResponse) return rateLimitResponse;
  const parsed = flashcardGenerateSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid flashcard generation request." }, { status: 400 });
  }

  try {
    const job = await createStudyGenerationJob({
      userId: user.id,
      type: "FLASHCARDS",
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
