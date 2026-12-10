import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchWithRetry, withTimeout } from "./fetch-with-retry";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AI provider request resilience", () => {
  it("retries rate-limited requests before returning a response", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response("limited", {
          status: 429,
          headers: { "retry-after": "0.001" },
        }),
      )
      .mockResolvedValueOnce(new Response("ready", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await fetchWithRetry("https://provider.test", {});
    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("combines a request abort signal with its timeout", async () => {
    const controller = new AbortController();
    const signal = withTimeout(controller.signal, 1);
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(signal.aborted).toBe(true);
  });
});
