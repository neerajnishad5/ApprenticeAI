import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { updateMaterialSchema } from "@/lib/study-materials/schemas";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const user = await requireCurrentUser();
  const { id } = await context.params;
  const parsed = updateMaterialSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success || Object.keys(parsed.data ?? {}).length === 0) {
    return NextResponse.json({ error: "Invalid study material update." }, { status: 400 });
  }

  const updated = await prisma.studyMaterial.updateMany({
    where: { id, userId: user.id },
    data: parsed.data,
  });
  if (!updated.count) {
    return NextResponse.json({ error: "Study material not found." }, { status: 404 });
  }
  const material = await prisma.studyMaterial.findFirst({
    where: { id, userId: user.id },
  });
  return NextResponse.json({ material });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const user = await requireCurrentUser();
  const { id } = await context.params;
  const deleted = await prisma.studyMaterial.deleteMany({
    where: { id, userId: user.id },
  });
  if (!deleted.count) {
    return NextResponse.json({ error: "Study material not found." }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}
