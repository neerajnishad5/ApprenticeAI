import type { Prisma, StudyGenerationType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { aiService } from "@/lib/ai/ai-service";
import {
  buildFlashcardPrompt,
  buildMaterialPrompt,
  buildQuizPrompt,
  studyMaterialTask,
} from "./generation";
import {
  flashcardGenerateSchema,
  generatedFlashcardsSchema,
  generatedGlossarySchema,
  generatedQuizSchema,
  generatedStudyMaterialSchema,
  quizGenerateSchema,
  studyMaterialGenerateSchema,
} from "./schemas";
import {
  loadStudySources,
  resolveSourceIndices,
} from "./source-context";
import { validateSourceCitations } from "./source-reference";

export type StudyGenerationResult = {
  resourceType: "material" | "flashcards" | "quiz";
  resourceIds: string[];
};

export async function executeStudyGeneration(
  jobId: string,
  userId: string,
  type: StudyGenerationType,
  input: Prisma.JsonValue,
): Promise<StudyGenerationResult> {
  switch (type) {
    case "MATERIAL":
      return generateMaterial(jobId, userId, studyMaterialGenerateSchema.parse(input));
    case "FLASHCARDS":
      return generateFlashcards(jobId, userId, flashcardGenerateSchema.parse(input));
    case "QUIZ":
      return generateQuiz(jobId, userId, quizGenerateSchema.parse(input));
  }
}

async function generateMaterial(
  jobId: string,
  userId: string,
  input: ReturnType<typeof studyMaterialGenerateSchema.parse>,
): Promise<StudyGenerationResult> {
  const sources = await loadStudySources({
    userId,
    documentIds: input.documentIds,
  });
  const prompt = buildMaterialPrompt(input.kind, sources);
  const startedAt = Date.now();

  if (input.kind === "GLOSSARY") {
    const generated = await aiService.generateStructured(
      "glossary_generation",
      prompt,
      generatedGlossarySchema,
    );
    const terms = generated.value.terms.map((term) => ({
      ...term,
      sourceRefs: resolveSourceIndices(term.sourceIndices, sources),
    }));
    const sourceRefs = terms.flatMap((term) => term.sourceRefs);
    const body = terms
      .map(
        (term) =>
          `## ${term.term} ${term.sourceIndices.map((index) => `[${index}]`).join(" ")}\n\n${term.definition}\n\n*${term.category.toLowerCase()}*`,
      )
      .join("\n\n");
    const completion = JSON.stringify(generated.value);
    const material = await prisma.$transaction(async (tx) => {
      const created = await tx.studyMaterial.create({
        data: {
          userId,
          kind: input.kind,
          title: generated.value.title,
          body,
          structuredData: { terms },
          sourceRefs,
          provider: generated.provider,
        },
        select: { id: true },
      });
      await tx.aIUsage.create({
        data: {
          userId,
          provider: generated.provider,
          task: "glossary_generation",
          promptChars: prompt.length,
          completionChars: completion.length,
          latencyMs: Date.now() - startedAt,
        },
      });
      await tx.studyGenerationJob.update({
        where: { id: jobId },
        data: {
          status: "COMPLETED",
          result: { resourceType: "material", resourceIds: [created.id] },
          error: null,
        },
      });
      return created;
    });
    return { resourceType: "material", resourceIds: [material.id] };
  }

  const generated = await aiService.generateStructured(
    studyMaterialTask(input.kind),
    prompt,
    generatedStudyMaterialSchema,
  );
  const sourceRefs = resolveSourceIndices(generated.value.sourceIndices, sources);
  validateSourceCitations(generated.value.body, sources);
  const material = await prisma.$transaction(async (tx) => {
    const created = await tx.studyMaterial.create({
      data: {
        userId,
        kind: input.kind,
        title: generated.value.title,
        body: generated.value.body,
        structuredData: { sourceIndices: generated.value.sourceIndices },
        sourceRefs,
        provider: generated.provider,
      },
      select: { id: true },
    });
    await tx.aIUsage.create({
      data: {
        userId,
        provider: generated.provider,
        task: studyMaterialTask(input.kind),
        promptChars: prompt.length,
        completionChars: generated.value.body.length,
        latencyMs: Date.now() - startedAt,
      },
    });
    await tx.studyGenerationJob.update({
      where: { id: jobId },
      data: {
        status: "COMPLETED",
        result: { resourceType: "material", resourceIds: [created.id] },
        error: null,
      },
    });
    return created;
  });
  return { resourceType: "material", resourceIds: [material.id] };
}

async function generateFlashcards(
  jobId: string,
  userId: string,
  input: ReturnType<typeof flashcardGenerateSchema.parse>,
): Promise<StudyGenerationResult> {
  if (input.deckId) {
    const deck = await prisma.flashcardDeck.findFirst({
      where: { id: input.deckId, userId },
      select: { id: true },
    });
    if (!deck) throw new Error("Deck not found.");
  }

  const sources = await loadStudySources({
    userId,
    documentIds: input.documentIds,
    topic: input.topic,
  });
  const prompt = buildFlashcardPrompt({ ...input, sources });
  const startedAt = Date.now();
  const generated = await aiService.generateStructured(
    "flashcard_generation",
    prompt,
    generatedFlashcardsSchema,
  );
  if (generated.value.cards.length !== input.count) {
    throw new Error("The AI returned an unexpected number of flashcards. Please retry.");
  }
  const cards = generated.value.cards.map((card) => ({
    ...card,
    sourceRefs: resolveSourceIndices(card.sourceIndices, sources),
  }));
  const completion = JSON.stringify(generated.value);
  const savedIds = await prisma.$transaction(async (tx) => {
    const createdIds: string[] = [];
    for (const card of cards) {
      const created = await tx.flashcard.create({
        data: {
          userId,
          deckId: input.deckId ?? null,
          question: card.question,
          answer: card.answer,
          topic: card.topic,
          difficulty: card.difficulty,
          sourceRefs: card.sourceRefs,
        },
        select: { id: true },
      });
      createdIds.push(created.id);
    }
    await tx.aIUsage.create({
      data: {
        userId,
        provider: generated.provider,
        task: "flashcard_generation",
        promptChars: prompt.length,
        completionChars: completion.length,
        latencyMs: Date.now() - startedAt,
      },
    });
    await tx.studyGenerationJob.update({
      where: { id: jobId },
      data: {
        status: "COMPLETED",
        result: { resourceType: "flashcards", resourceIds: createdIds },
        error: null,
      },
    });
    return createdIds;
  });
  return { resourceType: "flashcards", resourceIds: savedIds };
}

async function generateQuiz(
  jobId: string,
  userId: string,
  input: ReturnType<typeof quizGenerateSchema.parse>,
): Promise<StudyGenerationResult> {
  const sources = await loadStudySources({
    userId,
    documentIds: input.documentIds,
    topic: input.topic,
  });
  const prompt = buildQuizPrompt({ ...input, sources });
  const startedAt = Date.now();
  const generated = await aiService.generateStructured(
    "quiz_generation",
    prompt,
    generatedQuizSchema,
  );
  if (
    generated.value.questions.length !== input.count ||
    generated.value.questions.some(
      (question) =>
        !input.questionTypes.includes(question.type) ||
        (input.difficulty !== "MIXED" &&
          question.difficulty !== input.difficulty),
    )
  ) {
    throw new Error("The AI returned quiz questions outside the requested configuration. Please retry.");
  }
  const questions = generated.value.questions.map((question) => ({
    ...question,
    sourceRefs: resolveSourceIndices(question.sourceIndices, sources),
  }));
  const completion = JSON.stringify(generated.value);
  const quiz = await prisma.$transaction(async (tx) => {
    const created = await tx.quiz.create({
      data: {
        userId,
        title: generated.value.title,
        difficulty: input.difficulty,
        topic: input.topic,
        timeLimitSeconds: input.timeLimitSeconds ?? null,
        documentIds: input.documentIds,
        questions: {
          create: questions.map((question, index) => ({
            order: index + 1,
            type: question.type,
            prompt: question.prompt,
            options: question.options,
            correctAnswer: question.correctAnswer,
            explanation: question.explanation,
            topic: question.topic,
            difficulty: question.difficulty,
            sourceRefs: question.sourceRefs,
          })),
        },
      },
      select: { id: true },
    });
    await tx.aIUsage.create({
      data: {
        userId,
        provider: generated.provider,
        task: "quiz_generation",
        promptChars: prompt.length,
        completionChars: completion.length,
        latencyMs: Date.now() - startedAt,
      },
    });
    await tx.studyGenerationJob.update({
      where: { id: jobId },
      data: {
        status: "COMPLETED",
        result: { resourceType: "quiz", resourceIds: [created.id] },
        error: null,
      },
    });
    return created;
  });
  return { resourceType: "quiz", resourceIds: [quiz.id] };
}
