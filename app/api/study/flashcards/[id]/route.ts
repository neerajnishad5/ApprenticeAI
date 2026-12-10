import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { updateFlashcardSchema } from "@/lib/study-materials/schemas";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const user = await requireCurrentUser();
  const { id } = await context.params;
  const parsed = updateFlashcardSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success || !Object.keys(parsed.data ?? {}).length) {
    return NextResponse.json({ error: "Invalid flashcard update." }, { status: 400 });
  }
  if (parsed.data.deckId) {
    const deck = await prisma.flashcardDeck.findFirst({
      where: { id: parsed.data.deckId, userId: user.id },
      select: { id: true },
    });
    if (!deck) {
      return NextResponse.json({ error: "Deck not found." }, { status: 404 });
    }
  }

  const updated = await prisma.flashcard.updateMany({
    where: { id, userId: user.id },
    data: parsed.data,
  });
  if (!updated.count) {
    return NextResponse.json({ error: "Flashcard not found." }, { status: 404 });
  }
  const card = await prisma.flashcard.findFirst({ where: { id, userId: user.id } });
  return NextResponse.json({ card });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const user = await requireCurrentUser();
  const { id } = await context.params;
  const deleted = await prisma.flashcard.deleteMany({ where: { id, userId: user.id } });
  if (!deleted.count) {
    return NextResponse.json({ error: "Flashcard not found." }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}
