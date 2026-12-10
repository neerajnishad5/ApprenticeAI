import { describe, expect, it } from "vitest";
import { chunkText, cleanExtractedText } from "./chunker";

describe("document text processing", () => {
  it("cleans repeated whitespace", () => {
    expect(cleanExtractedText("  Hello\r\nworld  \r\n\r\n\r\nNext")).toBe(
      "Hello\nworld\n\nNext",
    );
  });

  it("creates bounded chunks", () => {
    const chunks = chunkText("a".repeat(3000), 1000);
    expect(chunks).toHaveLength(3);
    expect(chunks.every((chunk) => chunk.length <= 1000)).toBe(true);
  });

  it("does not create chunks for empty text", () => {
    expect(chunkText("  ")).toEqual([]);
  });
});
