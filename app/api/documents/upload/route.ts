import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import {
  createStorageKey,
  documentStorage,
} from "@/lib/documents/storage";
import {
  MAX_DOCUMENT_SIZE_BYTES,
  SUPPORTED_DOCUMENT_TYPES,
} from "@/lib/documents/types";
import { enqueueDocumentProcessing } from "@/lib/documents/queue";

export async function POST(request: Request) {
  const user = await requireCurrentUser();
  const form = await request.formData();
  const files = form.getAll("files").filter((item): item is File => item instanceof File);
  if (!files.length) {
    return NextResponse.json({ error: "Select at least one document." }, { status: 400 });
  }

  const title = String(form.get("title") ?? "").trim();
  const description = String(form.get("description") ?? "").trim();
  const folderIdValue = String(form.get("folderId") ?? "").trim();
  const folderId = folderIdValue || null;
  const tags = String(form.get("tags") ?? "")
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 20);

  if (folderId) {
    const folder = await prisma.folder.findFirst({
      where: { id: folderId, userId: user.id },
      select: { id: true },
    });
    if (!folder) {
      return NextResponse.json({ error: "Folder not found." }, { status: 404 });
    }
  }

  const created = [];
  for (const file of files) {
    if (!SUPPORTED_DOCUMENT_TYPES.includes(file.type as typeof SUPPORTED_DOCUMENT_TYPES[number])) {
      return NextResponse.json(
        { error: `${file.name}: unsupported file type.` },
        { status: 400 },
      );
    }
    if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
      return NextResponse.json(
        { error: `${file.name}: file exceeds 20 MB.` },
        { status: 400 },
      );
    }

    const storageKey = createStorageKey(user.id, file.name);
    await documentStorage.put(storageKey, new Uint8Array(await file.arrayBuffer()));
    const document = await prisma.document.create({
      data: {
        title: files.length === 1 && title ? title : file.name.replace(/\.[^.]+$/, ""),
        description: description || null,
        originalName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        storageKey,
        userId: user.id,
        folderId,
        tags: { create: tags.map((name) => ({ name })) },
      },
    });
    await enqueueDocumentProcessing(document.id);
    created.push(document);
  }

  return NextResponse.json({ documents: created }, { status: 201 });
}
