import { NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { newConversationSchema } from "@/lib/ai/chat-schemas";

export async function GET() {
  const user = await requireCurrentUser();
  const conversations = await prisma.conversation.findMany({
    where: { userId: user.id },
    select: {
      id: true,
      title: true,
      updatedAt: true,
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { content: true, role: true },
      },
    },
    orderBy: { updatedAt: "desc" },
  });
  return NextResponse.json({ conversations });
}

export async function POST(request: Request) {
  const user = await requireCurrentUser();
  const parsed = newConversationSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid conversation details." }, { status: 400 });
  }

  const conversation = await prisma.conversation.create({
    data: { userId: user.id, title: parsed.data.title ?? "New conversation" },
  });
  return NextResponse.json({ conversation }, { status: 201 });
}
