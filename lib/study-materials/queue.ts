import { Queue } from "bullmq";
import IORedis from "ioredis";
import {
  STUDY_GENERATION_QUEUE_NAME,
  type StudyGenerationQueuePayload,
} from "./queue-constants";

export { STUDY_GENERATION_QUEUE_NAME } from "./queue-constants";
export type { StudyGenerationQueuePayload } from "./queue-constants";

const connection = new IORedis(
  process.env.REDIS_URL ?? "redis://127.0.0.1:6379",
  { maxRetriesPerRequest: null },
);

export const studyGenerationQueue = new Queue<StudyGenerationQueuePayload>(
  STUDY_GENERATION_QUEUE_NAME,
  { connection },
);

export async function enqueueStudyGeneration(
  payload: StudyGenerationQueuePayload,
) {
  await studyGenerationQueue.add("generate-study-material", payload, {
    jobId: payload.jobId,
    attempts: 2,
    backoff: { type: "exponential", delay: 5_000 },
    removeOnComplete: { count: 100 },
    removeOnFail: { count: 200 },
  });
}
