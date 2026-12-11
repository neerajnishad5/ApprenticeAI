import { z } from "zod";

export const studyMaterialKinds = [
  "SHORT_SUMMARY",
  "DETAILED_SUMMARY",
  "CHAPTER_SUMMARY",
  "TOPIC_SUMMARY",
  "KEY_TAKEAWAYS",
  "DEFINITIONS",
  "FORMULAS",
  "REVISION_NOTES",
  "GLOSSARY",
] as const;

export const quizQuestionTypes = [
  "MULTIPLE_CHOICE",
  "TRUE_FALSE",
  "FILL_IN_BLANK",
  "SHORT_ANSWER",
  "SCENARIO_BASED",
  "CODE_BASED",
  "INTERVIEW_STYLE",
] as const;

export const difficultyLevels = ["EASY", "MEDIUM", "HARD"] as const;
export const quizDifficulties = [...difficultyLevels, "MIXED"] as const;

const documentSelection = z.object({
  documentIds: z.array(z.string().cuid()).min(1).max(12),
});

export const studyMaterialGenerateSchema = documentSelection.extend({
  kind: z.enum(studyMaterialKinds),
});

export const flashcardGenerateSchema = documentSelection.extend({
  count: z.number().int().min(1).max(30).default(10),
  topic: z.string().trim().max(120).optional(),
  deckId: z.string().cuid().nullable().optional(),
});

export const quizGenerateSchema = documentSelection.extend({
  count: z.number().int().min(1).max(30).default(10),
  questionTypes: z.array(z.enum(quizQuestionTypes)).min(1).max(7),
  difficulty: z.enum(quizDifficulties).default("MIXED"),
  topic: z.string().trim().max(120).optional(),
  timeLimitSeconds: z.number().int().min(60).max(7200).nullable().optional(),
});

export const generatedStudyMaterialSchema = z.object({
  title: z.string().trim().min(2).max(200),
  body: z.string().trim().min(10).max(30_000),
  sourceIndices: z.array(z.number().int().positive()).min(1).max(24),
});

export const generatedGlossarySchema = z.object({
  title: z.string().trim().min(2).max(200),
  terms: z
    .array(
      z.object({
        term: z.string().trim().min(1).max(160),
        definition: z.string().trim().min(1).max(1500),
        category: z.enum(["TERM", "ACRONYM", "TECHNICAL", "FORMULA"]),
        sourceIndices: z.array(z.number().int().positive()).min(1).max(5),
      }),
    )
    .min(1)
    .max(60),
});

export const generatedFlashcardsSchema = z.object({
  cards: z
    .array(
      z.object({
        question: z.string().trim().min(5).max(1000),
        answer: z.string().trim().min(1).max(3000),
        topic: z.string().trim().min(1).max(120),
        difficulty: z.enum(difficultyLevels),
        sourceIndices: z.array(z.number().int().positive()).min(1).max(5),
      }),
    )
    .min(1)
    .max(30),
});

const generatedQuizQuestionSchema = z
  .object({
    type: z.enum(quizQuestionTypes),
    prompt: z.string().trim().min(5).max(2000),
    options: z.array(z.string().trim().min(1).max(500)).max(8).default([]),
    correctAnswer: z.string().trim().min(1).max(2000),
    explanation: z.string().trim().min(1).max(2000),
    topic: z.string().trim().min(1).max(120),
    difficulty: z.enum(difficultyLevels),
    sourceIndices: z.array(z.number().int().positive()).min(1).max(5),
  })
  .superRefine((question, context) => {
    if (
      question.type === "MULTIPLE_CHOICE" &&
      (question.options.length < 2 ||
        !question.options.some(
          (option) =>
            option.trim().toLowerCase() ===
            question.correctAnswer.trim().toLowerCase(),
        ))
    ) {
      context.addIssue({
        code: "custom",
        message: "Multiple-choice answers must match one of the options.",
        path: ["correctAnswer"],
      });
    }

    if (
      question.type === "TRUE_FALSE" &&
      !["true", "false"].includes(question.correctAnswer.toLowerCase())
    ) {
      context.addIssue({
        code: "custom",
        message: "True/false answers must be True or False.",
        path: ["correctAnswer"],
      });
    }
  });

export const generatedQuizSchema = z.object({
  title: z.string().trim().min(2).max(200),
  questions: z.array(generatedQuizQuestionSchema).min(1).max(30),
});

export const createFlashcardSchema = z.object({
  question: z.string().trim().min(3).max(1000),
  answer: z.string().trim().min(1).max(3000),
  topic: z.string().trim().min(1).max(120),
  difficulty: z.enum(difficultyLevels).default("MEDIUM"),
  deckId: z.string().cuid().nullable().optional(),
});

export const updateFlashcardSchema = createFlashcardSchema.partial().extend({
  favorite: z.boolean().optional(),
});

export const deckSchema = z.object({
  name: z.string().trim().min(1).max(100),
});

export const updateMaterialSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  body: z.string().trim().min(1).max(30_000).optional(),
});

export const submitQuizAttemptSchema = z.object({
  answers: z.record(z.string(), z.string().max(5000)),
  sessionId: z.string().cuid(),
});

const editableQuizQuestionSchema = z
  .object({
    id: z.string().cuid(),
    type: z.enum(quizQuestionTypes),
    prompt: z.string().trim().min(5).max(2000),
    options: z.array(z.string().trim().min(1).max(500)).max(8),
    correctAnswer: z.string().trim().min(1).max(2000),
    explanation: z.string().trim().min(1).max(2000),
    topic: z.string().trim().min(1).max(120),
    difficulty: z.enum(difficultyLevels),
  })
  .superRefine((question, context) => {
    if (
      question.type === "MULTIPLE_CHOICE" &&
      (question.options.length < 2 ||
        !question.options.some(
          (option) =>
            option.trim().toLowerCase() ===
            question.correctAnswer.trim().toLowerCase(),
        ))
    ) {
      context.addIssue({
        code: "custom",
        message: "Multiple-choice answers must match one of the options.",
        path: ["correctAnswer"],
      });
    }

    if (
      question.type === "TRUE_FALSE" &&
      !["true", "false"].includes(question.correctAnswer.toLowerCase())
    ) {
      context.addIssue({
        code: "custom",
        message: "True/false answers must be True or False.",
        path: ["correctAnswer"],
      });
    }
  });

export const updateQuizSchema = z
  .object({
    title: z.string().trim().min(2).max(200).optional(),
    questions: z.array(editableQuizQuestionSchema).min(1).max(30).optional(),
  })
  .refine(
    (value) =>
      value.title !== undefined ||
      (value.questions !== undefined && value.questions.length > 0),
    { message: "At least one quiz field must be updated." },
  )
  .superRefine((value, context) => {
    if (!value.questions) return;
    const ids = value.questions.map((question) => question.id);
    if (new Set(ids).size !== ids.length) {
      context.addIssue({
        code: "custom",
        message: "Quiz question IDs must be unique.",
        path: ["questions"],
      });
    }
  });

export const flashcardReviewSchema = z.object({
  cardId: z.string().cuid(),
  rating: z.enum(["AGAIN", "HARD", "GOOD", "EASY"]),
  reviewStartedAt: z.string().datetime(),
});
