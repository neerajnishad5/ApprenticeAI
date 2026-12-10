import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { renameConversationSchema } from "@/lib/ai/chat-schemas";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const user = await requireCurrentUser();
  const { id } = await context.params;
  const conversation = await prisma.conversation.findFirst({
    where: { id, userId: user.id },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!conversation) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }
  return NextResponse.json({ conversation });
}

export async function PATCH(request: Request, context: RouteContext) {
  const user = await requireCurrentUser();
  const { id } = await context.params;
  const parsed = renameConversationSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid conversation title." }, { status: 400 });
  }

  const updated = await prisma.conversation.updateMany({
    where: { id, userId: user.id },
    data: { title: parsed.data.title },
  });
  if (!updated.count) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const user = await requireCurrentUser();
  const { id } = await context.params;
  const deleted = await prisma.conversation.deleteMany({
    where: { id, userId: user.id },
  });
  if (!deleted.count) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}
