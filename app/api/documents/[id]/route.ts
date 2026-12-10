import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { updateDocumentSchema } from "@/lib/documents/schemas";
import { documentStorage } from "@/lib/documents/storage";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await requireCurrentUser();
  const { id } = await context.params;
  const parsed = updateDocumentSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid document details." }, { status: 400 });
  }

  const document = await prisma.document.findFirst({
    where: { id, userId: user.id },
  });
  if (!document) return NextResponse.json({ error: "Document not found." }, { status: 404 });

  if (parsed.data.folderId) {
    const folder = await prisma.folder.findFirst({
      where: { id: parsed.data.folderId, userId: user.id },
    });
    if (!folder) return NextResponse.json({ error: "Folder not found." }, { status: 404 });
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (parsed.data.tags) {
      await tx.documentTag.deleteMany({ where: { documentId: id } });
      await tx.documentTag.createMany({
        data: parsed.data.tags.map((name) => ({ name, documentId: id })),
        skipDuplicates: true,
      });
    }
    return tx.document.update({
      where: { id },
      data: {
        title: parsed.data.title,
        description: parsed.data.description,
        folderId: parsed.data.folderId,
      },
      include: { tags: true, folder: true },
    });
  });

  return NextResponse.json({ document: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await requireCurrentUser();
  const { id } = await context.params;
  const document = await prisma.document.findFirst({
    where: { id, userId: user.id },
  });
  if (!document) return NextResponse.json({ error: "Document not found." }, { status: 404 });

  await prisma.document.delete({ where: { id } });
  await documentStorage.delete(document.storageKey);
  return NextResponse.json({ success: true });
}
