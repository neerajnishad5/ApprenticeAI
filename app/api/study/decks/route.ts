import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { deckSchema } from "@/lib/study-materials/schemas";

export async function GET() {
  const user = await requireCurrentUser();
  const decks = await prisma.flashcardDeck.findMany({
    where: { userId: user.id },
    include: { _count: { select: { cards: true } } },
    orderBy: { name: "asc" },
  });
  return NextResponse.json({ decks });
}

export async function POST(request: Request) {
  const user = await requireCurrentUser();
  const parsed = deckSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid flashcard deck." }, { status: 400 });
  }

  try {
    const deck = await prisma.flashcardDeck.create({
      data: { userId: user.id, name: parsed.data.name },
    });
    return NextResponse.json({ deck }, { status: 201 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "A deck with that name already exists." },
        { status: 409 },
      );
    }
    throw error;
  }
}
