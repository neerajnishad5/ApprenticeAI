import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const user = await requireCurrentUser();
  const url = new URL(request.url);
  const folderId = url.searchParams.get("folderId");
  const tag = url.searchParams.get("tag");

  const documents = await prisma.document.findMany({
    where: {
      userId: user.id,
      ...(folderId ? { folderId } : {}),
      ...(tag ? { tags: { some: { name: tag } } } : {}),
    },
    include: {
      folder: { select: { id: true, name: true } },
      tags: { select: { name: true } },
    },
    orderBy: { updatedAt: "desc" },
  });
  return NextResponse.json({ documents });
}
