export async function generateGeminiEmbedding(text: string) {
  const apiKey = process.env.GEMINI_API_KEY;
  const model =
    process.env.GEMINI_EMBEDDING_MODEL ?? "gemini-embedding-001";
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: `models/${model}`,
        content: { parts: [{ text }] },
        outputDimensionality: 768,
      }),
      signal: AbortSignal.timeout(30_000),
    },
  );

  if (!response.ok) {
    throw new Error(`Gemini embeddings failed: ${response.status}`);
  }

  const data = (await response.json()) as {
    embedding?: { values?: number[] };
  };
  const values = data.embedding?.values;
  if (!values || values.length !== 768) {
    throw new Error("Gemini returned an invalid embedding.");
  }
  return values;
}
