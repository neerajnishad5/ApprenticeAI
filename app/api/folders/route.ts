import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { folderSchema } from "@/lib/documents/schemas";

export async function GET() {
  const user = await requireCurrentUser();
  const folders = await prisma.folder.findMany({
    where: { userId: user.id },
    include: { _count: { select: { documents: true } } },
    orderBy: { name: "asc" },
  });
  return NextResponse.json({ folders });
}

export async function POST(request: Request) {
  const user = await requireCurrentUser();
  const parsed = folderSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid folder name." }, { status: 400 });
  }

  try {
    const folder = await prisma.folder.create({
      data: { name: parsed.data.name, userId: user.id },
    });
    return NextResponse.json({ folder }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "A folder with this name already exists." }, { status: 409 });
  }
}
