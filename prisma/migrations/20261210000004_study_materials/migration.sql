CREATE TYPE "StudyMaterialKind" AS ENUM (
  'SHORT_SUMMARY',
  'DETAILED_SUMMARY',
  'CHAPTER_SUMMARY',
  'TOPIC_SUMMARY',
  'KEY_TAKEAWAYS',
  'DEFINITIONS',
  'FORMULAS',
  'REVISION_NOTES',
  'GLOSSARY'
);
CREATE TYPE "FlashcardDifficulty" AS ENUM ('EASY', 'MEDIUM', 'HARD');
CREATE TYPE "QuizDifficulty" AS ENUM ('EASY', 'MEDIUM', 'HARD', 'MIXED');
CREATE TYPE "QuizQuestionType" AS ENUM (
  'MULTIPLE_CHOICE',
  'TRUE_FALSE',
  'FILL_IN_BLANK',
  'SHORT_ANSWER',
  'SCENARIO_BASED',
  'CODE_BASED',
  'INTERVIEW_STYLE'
);
CREATE TYPE "StudyGenerationType" AS ENUM ('MATERIAL', 'FLASHCARDS', 'QUIZ');
CREATE TYPE "StudyGenerationStatus" AS ENUM ('QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED');

CREATE TABLE "StudyMaterial" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "kind" "StudyMaterialKind" NOT NULL,
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "structuredData" JSONB,
  "sourceRefs" JSONB NOT NULL,
  "provider" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "StudyMaterial_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "FlashcardDeck" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "FlashcardDeck_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Flashcard" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "deckId" TEXT,
  "question" TEXT NOT NULL,
  "answer" TEXT NOT NULL,
  "topic" TEXT NOT NULL,
  "difficulty" "FlashcardDifficulty" NOT NULL,
  "favorite" BOOLEAN NOT NULL DEFAULT false,
  "sourceRefs" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Flashcard_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Quiz" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "difficulty" "QuizDifficulty" NOT NULL,
  "topic" TEXT,
  "timeLimitSeconds" INTEGER,
  "documentIds" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Quiz_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "QuizQuestion" (
  "id" TEXT NOT NULL,
  "quizId" TEXT NOT NULL,
  "order" INTEGER NOT NULL,
  "type" "QuizQuestionType" NOT NULL,
  "prompt" TEXT NOT NULL,
  "options" JSONB,
  "correctAnswer" TEXT NOT NULL,
  "explanation" TEXT NOT NULL,
  "topic" TEXT NOT NULL,
  "difficulty" "FlashcardDifficulty" NOT NULL,
  "sourceRefs" JSONB NOT NULL,
  CONSTRAINT "QuizQuestion_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "QuizAttempt" (
  "id" TEXT NOT NULL,
  "quizId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "score" INTEGER NOT NULL,
  "total" INTEGER NOT NULL,
  "answers" JSONB NOT NULL,
  "results" JSONB NOT NULL,
  "startedAt" TIMESTAMP(3) NOT NULL,
  "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "QuizAttempt_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "StudyGenerationJob" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "type" "StudyGenerationType" NOT NULL,
  "status" "StudyGenerationStatus" NOT NULL DEFAULT 'QUEUED',
  "input" JSONB NOT NULL,
  "result" JSONB,
  "error" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "StudyGenerationJob_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "FlashcardDeck_userId_name_key" ON "FlashcardDeck"("userId", "name");
CREATE INDEX "FlashcardDeck_userId_idx" ON "FlashcardDeck"("userId");
CREATE INDEX "StudyMaterial_userId_kind_updatedAt_idx" ON "StudyMaterial"("userId", "kind", "updatedAt");
CREATE INDEX "Flashcard_userId_topic_idx" ON "Flashcard"("userId", "topic");
CREATE INDEX "Flashcard_deckId_idx" ON "Flashcard"("deckId");
CREATE INDEX "Quiz_userId_createdAt_idx" ON "Quiz"("userId", "createdAt");
CREATE UNIQUE INDEX "QuizQuestion_quizId_order_key" ON "QuizQuestion"("quizId", "order");
CREATE INDEX "QuizQuestion_quizId_idx" ON "QuizQuestion"("quizId");
CREATE INDEX "QuizAttempt_userId_submittedAt_idx" ON "QuizAttempt"("userId", "submittedAt");
CREATE INDEX "QuizAttempt_quizId_submittedAt_idx" ON "QuizAttempt"("quizId", "submittedAt");
CREATE INDEX "StudyGenerationJob_userId_createdAt_idx" ON "StudyGenerationJob"("userId", "createdAt");
CREATE INDEX "StudyGenerationJob_status_createdAt_idx" ON "StudyGenerationJob"("status", "createdAt");

ALTER TABLE "StudyMaterial" ADD CONSTRAINT "StudyMaterial_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FlashcardDeck" ADD CONSTRAINT "FlashcardDeck_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Flashcard" ADD CONSTRAINT "Flashcard_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Flashcard" ADD CONSTRAINT "Flashcard_deckId_fkey"
  FOREIGN KEY ("deckId") REFERENCES "FlashcardDeck"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Quiz" ADD CONSTRAINT "Quiz_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuizQuestion" ADD CONSTRAINT "QuizQuestion_quizId_fkey"
  FOREIGN KEY ("quizId") REFERENCES "Quiz"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuizAttempt" ADD CONSTRAINT "QuizAttempt_quizId_fkey"
  FOREIGN KEY ("quizId") REFERENCES "Quiz"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuizAttempt" ADD CONSTRAINT "QuizAttempt_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StudyGenerationJob" ADD CONSTRAINT "StudyGenerationJob_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
