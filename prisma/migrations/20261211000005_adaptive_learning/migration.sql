CREATE TYPE "SpacedRepetitionRating" AS ENUM ('AGAIN', 'HARD', 'GOOD', 'EASY');
CREATE TYPE "ConfidenceLevel" AS ENUM ('LOW', 'MEDIUM', 'HIGH');
CREATE TYPE "StudyActivityType" AS ENUM ('QUIZ_ATTEMPT', 'FLASHCARD_REVIEW');

ALTER TABLE "QuizAttempt"
  ADD COLUMN "correctCount" INTEGER NOT NULL DEFAULT 0;
UPDATE "QuizAttempt"
  SET "correctCount" = ROUND(("score"::NUMERIC * "total") / 100)::INTEGER;

ALTER TABLE "Flashcard"
  ADD COLUMN "easeFactor" DOUBLE PRECISION NOT NULL DEFAULT 2.5,
  ADD COLUMN "intervalDays" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "repetitions" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "lastReviewedAt" TIMESTAMP(3),
  ADD COLUMN "nextReviewAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE TABLE "FlashcardReview" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "flashcardId" TEXT NOT NULL,
  "topic" TEXT NOT NULL,
  "rating" "SpacedRepetitionRating" NOT NULL,
  "easeFactorBefore" DOUBLE PRECISION NOT NULL,
  "easeFactorAfter" DOUBLE PRECISION NOT NULL,
  "intervalDaysBefore" INTEGER NOT NULL,
  "intervalDaysAfter" INTEGER NOT NULL,
  "durationSeconds" INTEGER NOT NULL DEFAULT 0,
  "reviewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "FlashcardReview_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TopicProgress" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "topicKey" TEXT NOT NULL,
  "topic" TEXT NOT NULL,
  "totalQuestionsAttempted" INTEGER NOT NULL DEFAULT 0,
  "correctAnswers" INTEGER NOT NULL DEFAULT 0,
  "incorrectAnswers" INTEGER NOT NULL DEFAULT 0,
  "flashcardsReviewed" INTEGER NOT NULL DEFAULT 0,
  "flashcardsAgain" INTEGER NOT NULL DEFAULT 0,
  "flashcardScoreTotal" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "masteryScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "confidenceLevel" "ConfidenceLevel" NOT NULL DEFAULT 'LOW',
  "lastStudiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TopicProgress_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "StudyActivity" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "type" "StudyActivityType" NOT NULL,
  "topic" TEXT,
  "durationSeconds" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StudyActivity_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "QuizSession" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "quizId" TEXT NOT NULL,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  CONSTRAINT "QuizSession_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TopicProgress_userId_topicKey_key"
  ON "TopicProgress"("userId", "topicKey");
CREATE INDEX "Flashcard_userId_nextReviewAt_idx"
  ON "Flashcard"("userId", "nextReviewAt");
CREATE INDEX "FlashcardReview_userId_reviewedAt_idx"
  ON "FlashcardReview"("userId", "reviewedAt");
CREATE INDEX "FlashcardReview_userId_topic_reviewedAt_idx"
  ON "FlashcardReview"("userId", "topic", "reviewedAt");
CREATE INDEX "FlashcardReview_flashcardId_reviewedAt_idx"
  ON "FlashcardReview"("flashcardId", "reviewedAt");
CREATE INDEX "TopicProgress_userId_masteryScore_idx"
  ON "TopicProgress"("userId", "masteryScore");
CREATE INDEX "TopicProgress_userId_lastStudiedAt_idx"
  ON "TopicProgress"("userId", "lastStudiedAt");
CREATE INDEX "StudyActivity_userId_createdAt_idx"
  ON "StudyActivity"("userId", "createdAt");
CREATE INDEX "StudyActivity_userId_type_createdAt_idx"
  ON "StudyActivity"("userId", "type", "createdAt");
CREATE INDEX "QuizSession_userId_quizId_startedAt_idx"
  ON "QuizSession"("userId", "quizId", "startedAt");

ALTER TABLE "FlashcardReview"
  ADD CONSTRAINT "FlashcardReview_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "FlashcardReview_flashcardId_fkey"
  FOREIGN KEY ("flashcardId") REFERENCES "Flashcard"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TopicProgress"
  ADD CONSTRAINT "TopicProgress_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StudyActivity"
  ADD CONSTRAINT "StudyActivity_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuizSession"
  ADD CONSTRAINT "QuizSession_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "QuizSession_quizId_fkey"
  FOREIGN KEY ("quizId") REFERENCES "Quiz"("id") ON DELETE CASCADE ON UPDATE CASCADE;
