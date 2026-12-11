export type TopicEvidence = {
  totalQuestionsAttempted: number;
  correctAnswers: number;
  incorrectAnswers: number;
  flashcardsReviewed: number;
  flashcardsAgain: number;
  flashcardScoreTotal: number;
};

export function normalizeTopicKey(topic: string) {
  const normalized = topic
    .normalize("NFKC")
    .trim()
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
  return normalized || topic.trim().toLocaleLowerCase();
}

export function deriveTopicMastery(evidence: TopicEvidence) {
  const totalEvents =
    evidence.totalQuestionsAttempted + evidence.flashcardsReviewed;
  const correctEvidence = evidence.correctAnswers + evidence.flashcardScoreTotal;
  const masteryScore =
    totalEvents === 0 ? 0 : Math.round((correctEvidence / totalEvents) * 100);
  const confidenceLevel =
    totalEvents < 5 ? "LOW" : totalEvents < 10 ? "MEDIUM" : "HIGH";
  return {
    totalEvents,
    masteryScore,
    confidenceLevel,
    isWeak: totalEvents >= 5 && masteryScore <= 60,
  } as const;
}
