import "dotenv/config";
import IORedis from "ioredis";
import { Worker } from "bullmq";
import { prisma } from "../lib/prisma";
import { documentStorage } from "../lib/documents/storage";
import { extractDocumentText } from "../lib/documents/extractor";
import { chunkText, cleanExtractedText } from "../lib/documents/chunker";
import { generateGeminiEmbedding } from "../lib/ai/gemini-embeddings";

const connection = new IORedis(
  process.env.REDIS_URL ?? "redis://127.0.0.1:6379",
  { maxRetriesPerRequest: null },
);

const worker = new Worker(
  "document-processing",
  async (job) => {
    const { documentId } = job.data as { documentId: string };
    const document = await prisma.document.findUnique({
      where: { id: documentId },
    });
    if (!document) throw new Error("Document no longer exists.");

    await prisma.document.update({
      where: { id: documentId },
      data: { status: "PROCESSING", failureReason: null },
    });

    try {
      const file = await documentStorage.get(document.storageKey);
      const extracted = await extractDocumentText(document.mimeType, file);
      const cleaned = cleanExtractedText(extracted);
      if (!cleaned) throw new Error("No readable text was extracted.");

      const chunks = chunkText(cleaned);
      await prisma.documentChunk.deleteMany({ where: { documentId } });

      for (let index = 0; index < chunks.length; index += 1) {
        const chunk = await prisma.documentChunk.create({
          data: { documentId, chunkIndex: index, content: chunks[index] },
        });
        const embedding = await generateGeminiEmbedding(chunks[index]);
        const vector = `[${embedding.join(",")}]`;
        await prisma.$executeRaw`
          UPDATE "DocumentChunk"
          SET "embedding" = CAST(${vector} AS vector)
          WHERE "id" = ${chunk.id}
        `;
      }

      await prisma.document.update({
        where: { id: documentId },
        data: {
          status: "PROCESSED",
          extractedText: cleaned,
          processedAt: new Date(),
          failureReason: null,
        },
      });
    } catch (error) {
      await prisma.document.update({
        where: { id: documentId },
        data: {
          status: "FAILED",
          failureReason:
            error instanceof Error ? error.message : "Document processing failed.",
        },
      });
      throw error;
    }
  },
  { connection },
);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    void worker.close().then(async () => {
      await connection.quit();
      await prisma.$disconnect();
    });
  });
}
