import { Suspense } from "react";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { TutorChat } from "./tutor-chat";

export const instant = false;

export default function TutorPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <Suspense fallback={<p className="p-8 text-secondary-text">Loading tutor...</p>}>
        <TutorPageContent />
      </Suspense>
    </main>
  );
}

async function TutorPageContent() {
  const user = await requireCurrentUser();
  const [conversations, documents] = await Promise.all([
    prisma.conversation.findMany({
      where: { userId: user.id },
      select: { id: true, title: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.document.findMany({
      where: { userId: user.id, status: "PROCESSED" },
      select: { id: true, title: true },
      orderBy: { title: "asc" },
    }),
  ]);
  return (
    <TutorChat
      initialConversations={conversations}
      documents={documents}
      userName={user.name}
    />
  );
}
