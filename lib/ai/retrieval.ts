import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { generateGeminiEmbedding } from "@/lib/ai/gemini-embeddings";

export type RetrievedSource = {
  chunkId: string;
  documentId: string;
  title: string;
  chunkIndex: number;
  content: string;
  similarity: number;
};

type SearchRow = RetrievedSource;

export async function retrieveRelevantChunks(input: {
  userId: string;
  question: string;
  documentIds: string[];
  searchAll: boolean;
  limit?: number;
}): Promise<RetrievedSource[]> {
  if (!input.searchAll && input.documentIds.length === 0) return [];

  const processedDocuments = await prisma.document.findMany({
    where: {
      userId: input.userId,
      status: "PROCESSED",
      ...(!input.searchAll
        ? { id: { in: input.documentIds } }
        : {}),
    },
    select: { id: true },
  });

  if (
    !input.searchAll &&
    processedDocuments.length !== new Set(input.documentIds).size
  ) {
    throw new Error("One or more selected documents are not available.");
  }
  if (!processedDocuments.length) return [];

  const embedding = await generateGeminiEmbedding(input.question);
  const vector = `[${embedding.join(",")}]`;
  const documentFilter =
    !input.searchAll
      ? Prisma.sql`AND d."id" IN (${Prisma.join(input.documentIds)})`
      : Prisma.empty;
  const limit = Math.min(Math.max(input.limit ?? 5, 1), 10);

  const rows = await prisma.$queryRaw<SearchRow[]>`
    SELECT
      d."id" AS "documentId",
      d."title" AS "title",
      c."chunkIndex" AS "chunkIndex",
      c."id" AS "chunkId",
      c."content" AS "content",
      (1 - (c."embedding" <=> CAST(${vector} AS vector)))::float8 AS "similarity"
    FROM "DocumentChunk" c
    INNER JOIN "Document" d ON d."id" = c."documentId"
    WHERE d."userId" = ${input.userId}
      AND d."status" = 'PROCESSED'::"DocumentStatus"
      AND c."embedding" IS NOT NULL
      ${documentFilter}
    ORDER BY c."embedding" <=> CAST(${vector} AS vector)
    LIMIT ${limit}
  `;

  return rows.filter((row) => row.similarity >= 0.2);
}
