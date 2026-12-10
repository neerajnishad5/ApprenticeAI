import { describe, expect, it } from "vitest";
import { sampleStudyChunks } from "./source-selection";

function document(id: string, count: number) {
  return {
    id,
    title: `Document ${id}`,
    chunks: Array.from({ length: count }, (_, chunkIndex) => ({
      id: `${id}-${chunkIndex}`,
      chunkIndex,
      content: `chunk-${id}-${chunkIndex}`,
    })),
  };
}

describe("study source selection", () => {
  it("samples across the full document instead of only its opening chunks", () => {
    const sources = sampleStudyChunks([document("a", 100)], 4, 1000);
    expect(sources.map((source) => source.chunkIndex)).toEqual([0, 33, 66, 99]);
  });

  it("balances source coverage across selected documents", () => {
    const sources = sampleStudyChunks(
      [document("a", 30), document("b", 30)],
      4,
      1000,
    );
    expect(sources.map((source) => [source.documentId, source.chunkIndex])).toEqual([
      ["a", 0],
      ["b", 0],
      ["a", 29],
      ["b", 29],
    ]);
  });

  it("honors the context character limit", () => {
    const sources = sampleStudyChunks([document("a", 4)], 4, 9);
    expect(sources.map((source) => source.content.length)).toEqual([9]);
  });
});
