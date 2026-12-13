import "dotenv/config";
import IORedis from "ioredis";
import { Worker } from "bullmq";
import { prisma } from "../lib/prisma";
import {
  STUDY_GENERATION_QUEUE_NAME,
  type StudyGenerationQueuePayload,
} from "../lib/study-materials/queue-constants";
import { executeStudyGeneration } from "../lib/study-materials/generation-service";

const connection = new IORedis(
  process.env.REDIS_URL ?? "redis://127.0.0.1:6379",
  { maxRetriesPerRequest: null },
);

const worker = new Worker<StudyGenerationQueuePayload>(
  STUDY_GENERATION_QUEUE_NAME,
  async (job) => {
    const record = await prisma.studyGenerationJob.findFirst({
      where: { id: job.data.jobId, userId: job.data.userId },
    });
    if (!record) throw new Error("Study generation job no longer exists.");
    if (record.status === "COMPLETED") return record.result;

    await prisma.studyGenerationJob.update({
      where: { id: record.id },
      data: { status: "PROCESSING", error: null },
    });

    try {
      return await executeStudyGeneration(
        record.id,
        record.userId,
        record.type,
        record.input,
      );
    } catch (error) {
      const attempts = job.opts.attempts ?? 1;
      if (job.attemptsMade + 1 >= attempts) {
        await prisma.studyGenerationJob.update({
          where: { id: record.id },
          data: {
            status: "FAILED",
            error:
              error instanceof Error
                ? error.message
                : "Study material generation failed.",
          },
        });
      } else {
        await prisma.studyGenerationJob.update({
          where: { id: record.id },
          data: { status: "QUEUED" },
        });
      }
      throw error;
    }
  },
  { connection },
);

worker.on("failed", (job, error) => {
  console.error(`Study generation job ${job?.id ?? "unknown"} failed: ${error.message}`);
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    void worker.close().then(async () => {
      await connection.quit();
      await prisma.$disconnect();
    });
  });
}
