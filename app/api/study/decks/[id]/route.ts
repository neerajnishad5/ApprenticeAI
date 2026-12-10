import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { deckSchema } from "@/lib/study-materials/schemas";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const user = await requireCurrentUser();
  const { id } = await context.params;
  const parsed = deckSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid flashcard deck." }, { status: 400 });
  }
  try {
    const updated = await prisma.flashcardDeck.updateMany({
      where: { id, userId: user.id },
      data: { name: parsed.data.name },
    });
    if (!updated.count) {
      return NextResponse.json({ error: "Deck not found." }, { status: 404 });
    }
    const deck = await prisma.flashcardDeck.findFirst({ where: { id, userId: user.id } });
    return NextResponse.json({ deck });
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

export async function DELETE(_request: Request, context: RouteContext) {
  const user = await requireCurrentUser();
  const { id } = await context.params;
  const deleted = await prisma.flashcardDeck.deleteMany({
    where: { id, userId: user.id },
  });
  if (!deleted.count) {
    return NextResponse.json({ error: "Deck not found." }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}
