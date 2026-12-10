import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { enqueueDocumentProcessing } from "@/lib/documents/queue";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await requireCurrentUser();
  const { id } = await context.params;
  const document = await prisma.document.findFirst({
    where: { id, userId: user.id },
  });
  if (!document) return NextResponse.json({ error: "Document not found." }, { status: 404 });

  await prisma.document.update({
    where: { id },
    data: { status: "UPLOADED", failureReason: null, processedAt: null },
  });
  await enqueueDocumentProcessing(id);
  return NextResponse.json({ success: true });
}
