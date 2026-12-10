export type StudySource = {
  sourceIndex: number;
  documentId: string;
  documentTitle: string;
  chunkId: string;
  chunkIndex: number;
  content: string;
};

export function resolveSourceIndices(
  indices: number[],
  sources: StudySource[],
) {
  const unique = [...new Set(indices)];
  if (unique.some((index) => !sources.some((source) => source.sourceIndex === index))) {
    throw new Error("AI output referenced an unavailable source.");
  }
  return unique.map((index) => {
    const source = sources.find((item) => item.sourceIndex === index);
    if (!source) throw new Error("AI output referenced an unavailable source.");
    return {
      documentId: source.documentId,
      documentTitle: source.documentTitle,
      chunkId: source.chunkId,
      chunkIndex: source.chunkIndex,
      excerpt: source.content.slice(0, 320),
    };
  });
}

export function validateSourceCitations(body: string, sources: StudySource[]) {
  const citedIndices = [...body.matchAll(/\[(\d+)\]/g)].map((match) =>
    Number(match[1]),
  );
  if (
    citedIndices.some(
      (index) => !sources.some((source) => source.sourceIndex === index),
    )
  ) {
    throw new Error("AI output referenced an unavailable source.");
  }
}
