import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const user = await requireCurrentUser();
  const { id } = await context.params;
  const job = await prisma.studyGenerationJob.findFirst({
    where: { id, userId: user.id },
    select: {
      id: true,
      type: true,
      status: true,
      error: true,
      result: true,
      createdAt: true,
    },
  });
  if (!job) return NextResponse.json({ error: "Generation job not found." }, { status: 404 });
  return NextResponse.json({ job });
}
