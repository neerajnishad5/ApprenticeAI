import { Suspense } from "react";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { DocumentLibrary } from "./document-library";

export const instant = false;

export default function DocumentsPage() {
  return (
    <main className="min-h-screen bg-background px-6 py-10 text-foreground">
      <Suspense fallback={<p className="text-secondary-text">Loading documents...</p>}>
        <DocumentLibraryContent />
      </Suspense>
    </main>
  );
}

async function DocumentLibraryContent() {
  const user = await requireCurrentUser();
  const [documents, folders] = await Promise.all([
    prisma.document.findMany({
      where: { userId: user.id },
      include: { folder: true, tags: true },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.folder.findMany({
      where: { userId: user.id },
      include: { _count: { select: { documents: true } } },
      orderBy: { name: "asc" },
    }),
  ]);

  return <DocumentLibrary initialDocuments={documents} initialFolders={folders} />;
}
