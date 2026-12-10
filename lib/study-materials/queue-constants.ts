export const STUDY_GENERATION_QUEUE_NAME = "study-generation";

export type StudyGenerationQueuePayload = {
  jobId: string;
  userId: string;
};
