import { describe, expect, it } from "vitest";
import { readSSE } from "./read-sse";

describe("SSE reader", () => {
  it("handles event boundaries split across byte chunks", async () => {
    const parts = ["data: {\"a\"", ":1}\n\ndata: [DONE]\n\n"];
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const part of parts) {
          controller.enqueue(new TextEncoder().encode(part));
        }
        controller.close();
      },
    });

    const events = [];
    for await (const event of readSSE(stream)) events.push(event);
    expect(events).toEqual(['{"a":1}', "[DONE]"]);
  });
});
