import { prisma } from "@/lib/prisma";
import { normalizeTopicKey } from "./topic-mastery";

type ReferencedSource = {
  topic: string;
  sourceRefs: unknown;
};

function sourceDocumentIds(sourceRefs: unknown) {
  if (!Array.isArray(sourceRefs)) return [];
  return sourceRefs.flatMap((source) =>
    typeof source === "object" &&
    source !== null &&
    "documentId" in source &&
    typeof source.documentId === "string"
      ? [source.documentId]
      : [],
  );
}

export async function getTopicSourceDocuments(
  userId: string,
  topics: string[],
) {
  if (!topics.length) return {} satisfies Record<string, string[]>;
  const topicFilters = topics.map((topic) => ({
    topic: { equals: topic, mode: "insensitive" as const },
  }));
  const [cards, questions] = await Promise.all([
    prisma.flashcard.findMany({
      where: { userId, OR: topicFilters },
      select: { topic: true, sourceRefs: true },
      orderBy: { updatedAt: "desc" },
      take: 500,
    }),
    prisma.quizQuestion.findMany({
      where: { quiz: { userId }, OR: topicFilters },
      select: { topic: true, sourceRefs: true },
      orderBy: { quiz: { updatedAt: "desc" } },
      take: 500,
    }),
  ]);
  const sourceRows: ReferencedSource[] = [...cards, ...questions];
  const rowsByTopic = new Map<string, Set<string>>();
  for (const row of sourceRows) {
    const key = normalizeTopicKey(row.topic);
    const ids = rowsByTopic.get(key) ?? new Set<string>();
    for (const id of sourceDocumentIds(row.sourceRefs)) ids.add(id);
    rowsByTopic.set(key, ids);
  }
  const requestedIds = [...new Set([...rowsByTopic.values()].flatMap((ids) => [...ids]))];
  if (!requestedIds.length) return {} satisfies Record<string, string[]>;
  const ownedDocuments = await prisma.document.findMany({
    where: {
      userId,
      status: "PROCESSED",
      id: { in: requestedIds },
    },
    select: { id: true },
  });
  const ownedIds = new Set(ownedDocuments.map((document) => document.id));
  return Object.fromEntries(
    topics.map((topic) => [
      topic,
      [...(rowsByTopic.get(normalizeTopicKey(topic)) ?? [])]
        .filter((id) => ownedIds.has(id))
        .slice(0, 3),
    ]),
  ) satisfies Record<string, string[]>;
}
