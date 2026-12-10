import { Queue } from "bullmq";
import IORedis from "ioredis";

export const DOCUMENT_QUEUE_NAME = "document-processing";

const connection = new IORedis(process.env.REDIS_URL ?? "redis://127.0.0.1:6379", {
  maxRetriesPerRequest: null,
});

export const documentQueue = new Queue(DOCUMENT_QUEUE_NAME, { connection });

export async function enqueueDocumentProcessing(documentId: string) {
  await documentQueue.add(
    "process-document",
    { documentId },
    {
      jobId: `document-${documentId}`,
      attempts: 3,
      backoff: { type: "exponential", delay: 5_000 },
      removeOnComplete: { count: 100 },
      removeOnFail: { count: 200 },
    },
  );
}
