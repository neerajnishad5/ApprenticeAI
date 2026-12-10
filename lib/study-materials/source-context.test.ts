import { describe, expect, it } from "vitest";
import {
  resolveSourceIndices,
  type StudySource,
  validateSourceCitations,
} from "./source-reference";

const sources: StudySource[] = [
  {
    sourceIndex: 1,
    documentId: "doc-1",
    documentTitle: "Biology",
    chunkId: "chunk-1",
    chunkIndex: 2,
    content: "Mitochondria make ATP.",
  },
];

describe("study material source references", () => {
  it("resolves and deduplicates valid source indices", () => {
    expect(resolveSourceIndices([1, 1], sources)).toEqual([
      {
        documentId: "doc-1",
        documentTitle: "Biology",
        chunkId: "chunk-1",
        chunkIndex: 2,
        excerpt: "Mitochondria make ATP.",
      },
    ]);
  });

  it("rejects citations the model cannot reference", () => {
    expect(() => resolveSourceIndices([2], sources)).toThrow(
      "AI output referenced an unavailable source.",
    );
    expect(() => validateSourceCitations("See [2].", sources)).toThrow(
      "AI output referenced an unavailable source.",
    );
  });
});
