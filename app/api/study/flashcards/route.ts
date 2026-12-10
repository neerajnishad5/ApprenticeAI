import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { createFlashcardSchema } from "@/lib/study-materials/schemas";

export async function GET(request: Request) {
  const user = await requireCurrentUser();
  const { searchParams } = new URL(request.url);
  const deckId = searchParams.get("deckId");
  const favorite = searchParams.get("favorite");
  const cards = await prisma.flashcard.findMany({
    where: {
      userId: user.id,
      ...(deckId ? { deckId } : {}),
      ...(favorite === "true" || favorite === "false"
        ? { favorite: favorite === "true" }
        : {}),
    },
    orderBy: { updatedAt: "desc" },
    take: 300,
  });
  return NextResponse.json({ cards });
}

export async function POST(request: Request) {
  const user = await requireCurrentUser();
  const parsed = createFlashcardSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid flashcard." }, { status: 400 });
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

  const card = await prisma.flashcard.create({
    data: { ...parsed.data, userId: user.id },
  });
  return NextResponse.json({ card }, { status: 201 });
}
