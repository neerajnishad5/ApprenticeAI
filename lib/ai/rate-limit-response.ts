import { NextResponse } from "next/server";
import { checkAIRateLimit } from "./rate-limit";

export async function getAIRateLimitResponse(userId: string) {
  try {
    const limit = await checkAIRateLimit(userId);
    if (limit.allowed) return null;
    return NextResponse.json(
      { error: "AI request limit reached. Try again shortly." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  } catch {
    return NextResponse.json(
      { error: "AI request limiter is unavailable. Please try again shortly." },
      { status: 503 },
    );
  }
}
