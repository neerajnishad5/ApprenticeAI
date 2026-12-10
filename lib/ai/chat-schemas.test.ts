import { describe, expect, it } from "vitest";
import { chatRequestSchema } from "./chat-schemas";

describe("tutor chat request validation", () => {
  it("accepts a null conversation ID when starting a new conversation", () => {
    const result = chatRequestSchema.safeParse({
      conversationId: null,
      message: "Explain this topic",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.conversationId).toBeUndefined();
    }
  });
});
