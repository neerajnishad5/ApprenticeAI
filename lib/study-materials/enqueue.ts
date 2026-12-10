import { Prisma, type StudyGenerationType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { enqueueStudyGeneration } from "./queue";

export async function createStudyGenerationJob(input: {
  userId: string;
  type: StudyGenerationType;
  input: unknown;
}) {
  const serializedInput = JSON.stringify(input);
  if (!serializedInput) throw new Error("Unable to serialize study generation request.");
  const job = await prisma.studyGenerationJob.create({
    data: {
      userId: input.userId,
      type: input.type,
      input: JSON.parse(serializedInput) as Prisma.InputJsonValue,
    },
    select: { id: true, status: true, createdAt: true },
  });

  try {
    await enqueueStudyGeneration({ jobId: job.id, userId: input.userId });
  } catch (error) {
    await prisma.studyGenerationJob.update({
      where: { id: job.id },
      data: {
        status: "FAILED",
        error: error instanceof Error ? error.message : "Unable to start generation.",
      },
    });
    throw error;
  }
  return job;
}
