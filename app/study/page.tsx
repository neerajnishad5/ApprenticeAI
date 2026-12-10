import { Suspense } from "react";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { StudyWorkspace } from "./study-workspace";

export const instant = false;

export default function StudyPage() {
  return (
    <main className="min-h-screen bg-background px-5 py-8 text-foreground sm:px-8">
      <Suspense fallback={<p className="text-secondary-text">Loading study tools...</p>}>
        <StudyWorkspaceContent />
      </Suspense>
    </main>
  );
}

async function StudyWorkspaceContent() {
  const user = await requireCurrentUser();
  const documents = await prisma.document.findMany({
    where: { userId: user.id, status: "PROCESSED" },
    select: { id: true, title: true },
    orderBy: { title: "asc" },
  });
  return <StudyWorkspace documents={documents} />;
}
