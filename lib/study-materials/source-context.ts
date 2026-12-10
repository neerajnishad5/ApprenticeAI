import { prisma } from "@/lib/prisma";
import { retrieveRelevantChunks } from "@/lib/ai/retrieval";
import type { StudySource } from "./source-reference";
import { sampleStudyChunks } from "./source-selection";

export { resolveSourceIndices } from "./source-reference";
export type { StudySource } from "./source-reference";

export class StudySourceError extends Error {}

export async function loadStudySources(input: {
  userId: string;
  documentIds: string[];
  topic?: string;
}): Promise<StudySource[]> {
  const documentIds = [...new Set(input.documentIds)];
  if (documentIds.length !== input.documentIds.length) {
    throw new StudySourceError("Duplicate document selections are not allowed.");
  }

  if (input.topic) {
    const relevant = await retrieveRelevantChunks({
      userId: input.userId,
      question: input.topic,
      documentIds,
      searchAll: false,
      limit: 10,
    });
    if (!relevant.length) {
      throw new StudySourceError("No matching passages were found for that topic.");
    }
    return relevant.map((source, index) => ({
      sourceIndex: index + 1,
      documentId: source.documentId,
      documentTitle: source.title,
      chunkId: source.chunkId,
      chunkIndex: source.chunkIndex,
      content: source.content,
    }));
  }

  const documents = await prisma.document.findMany({
    where: {
      userId: input.userId,
      status: "PROCESSED",
      id: { in: documentIds },
    },
    select: {
      id: true,
      title: true,
      chunks: {
        orderBy: { chunkIndex: "asc" },
        select: { id: true, chunkIndex: true, content: true },
      },
    },
  });

  if (documents.length !== documentIds.length) {
    throw new StudySourceError("One or more selected documents are not available.");
  }

  const maxChunks = 24;
  const maxCharacters = 36_000;
  const sources = sampleStudyChunks(documents, maxChunks, maxCharacters);
  if (!sources.length) {
    throw new StudySourceError("Selected documents do not contain processed text.");
  }

  return sources.map((source, index) => ({
    ...source,
    sourceIndex: index + 1,
  }));
}

export function formatStudySources(sources: StudySource[]) {
  return sources
    .map(
      (source) =>
        `[${source.sourceIndex}] ${source.documentTitle} (section ${source.chunkIndex + 1})\n${source.content}`,
    )
    .join("\n\n");
}
