import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { textDocumentSchema } from "@/lib/documents/schemas";
import { documentStorage } from "@/lib/documents/storage";
import { enqueueDocumentProcessing } from "@/lib/documents/queue";

export async function POST(request: Request) {
  const user = await requireCurrentUser();
  const parsed = textDocumentSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid document details.", issues: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const body = parsed.data;
  const storageKey = `text/${user.id}/${crypto.randomUUID()}.txt`;
  await documentStorage.put(storageKey, new TextEncoder().encode(body.content));

  if (body.folderId) {
    const folder = await prisma.folder.findFirst({
      where: { id: body.folderId, userId: user.id },
      select: { id: true },
    });
    if (!folder) {
      return NextResponse.json({ error: "Folder not found." }, { status: 404 });
    }
  }

  const document = await prisma.document.create({
    data: {
      title: body.title,
      description: body.description,
      originalName: null,
      mimeType: "text/plain",
      sizeBytes: new TextEncoder().encode(body.content).length,
      storageKey,
      userId: user.id,
      folderId: body.folderId,
      tags: {
        create: body.tags.map((name) => ({ name })),
      },
    },
  });

  await enqueueDocumentProcessing(document.id);
  return NextResponse.json({ document }, { status: 201 });
}
