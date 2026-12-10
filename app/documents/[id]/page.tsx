import { notFound } from "next/navigation";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { DocumentViewer } from "./document-viewer";

export const instant = false;

export default async function DocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireCurrentUser();
  const { id } = await params;
  const document = await prisma.document.findFirst({
    where: { id, userId: user.id },
    include: { folder: true, tags: true },
  });
  if (!document) notFound();

  return (
    <main className="min-h-screen bg-background px-6 py-10 text-foreground">
      <DocumentViewer document={document} />
    </main>
  );
}
