import { deriveTopicMastery, type TopicEvidence } from "./topic-mastery";

export type TopicForRecommendation = TopicEvidence & {
  topic: string;
  lastStudiedAt: Date | string;
};

export type LearningRecommendation = {
  id: string;
  title: string;
  detail: string;
  href: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
};

export function buildLearningRecommendations(input: {
  topics: TopicForRecommendation[];
  dueCards: number;
  documentIds: string[];
  topicDocumentIds?: Record<string, string[]>;
  recentQuizAccuracy: number | null;
  previousQuizAccuracy: number | null;
  now?: Date;
}): LearningRecommendation[] {
  const now = input.now ?? new Date();
  const recommendations: LearningRecommendation[] = [];

  if (input.dueCards > 0) {
    recommendations.push({
      id: "due-flashcards",
      title: `Review ${input.dueCards} flashcard${input.dueCards === 1 ? "" : "s"} due today`,
      detail: "A quick review now keeps your spaced-repetition schedule on track.",
      href: "/study?tab=review",
      priority: "HIGH",
    });
  }

  const topicIds = input.documentIds
    .slice(0, 12)
    .map((id) => `documentIds=${encodeURIComponent(id)}`)
    .join("&");
  for (const topic of input.topics) {
    const mastery = deriveTopicMastery(topic);
    if (mastery.isWeak) {
      const topicQuery = encodeURIComponent(topic.topic);
      recommendations.push({
        id: `notes-${topic.topic}`,
        title: `Re-read notes on ${topic.topic}`,
        detail: "Review the source material connected to your recent quiz and flashcard activity.",
        href: input.topicDocumentIds?.[topic.topic]?.[0]
          ? `/documents/${input.topicDocumentIds[topic.topic][0]}`
          : "/documents",
        priority: "HIGH",
      });
      recommendations.push({
        id: `weak-${topic.topic}`,
        title: `Revise ${topic.topic}`,
        detail: `${mastery.masteryScore}% mastery from ${mastery.totalEvents} quiz and flashcard checks. Try a simpler explanation and focused practice.`,
        href: `/study?tab=quizzes&topic=${topicQuery}${topicIds ? `&${topicIds}` : ""}`,
        priority: "HIGH",
      });
      recommendations.push({
        id: `tutor-${topic.topic}`,
        title: `Ask the tutor about ${topic.topic}`,
        detail: "Get a simpler explanation grounded in your study documents.",
        href: `/tutor?question=${encodeURIComponent(`Explain ${topic.topic} simply, with a real-world example.`)}`,
        priority: "MEDIUM",
      });
      if (topicIds) {
        recommendations.push({
          id: `flashcards-${topic.topic}`,
          title: `Review flashcards for ${topic.topic}`,
          detail: "Strengthen recall with cards related to this topic.",
          href: `/study?tab=flashcards&topic=${topicQuery}`,
          priority: "MEDIUM",
        });
      }
      continue;
    }

    const daysSinceStudied = Math.floor(
      (now.getTime() - new Date(topic.lastStudiedAt).getTime()) / 86_400_000,
    );
    if (mastery.totalEvents >= 5 && daysSinceStudied >= 4) {
      recommendations.push({
        id: `stale-${topic.topic}`,
        title: `Revisit ${topic.topic}`,
        detail: `You last practised this topic ${daysSinceStudied} days ago.`,
        href: `/study?tab=quizzes&topic=${encodeURIComponent(topic.topic)}${topicIds ? `&${topicIds}` : ""}`,
        priority: "MEDIUM",
      });
    }
  }

  if (
    input.recentQuizAccuracy !== null &&
    input.previousQuizAccuracy !== null &&
    input.recentQuizAccuracy - input.previousQuizAccuracy >= 10
  ) {
    recommendations.push({
      id: "quiz-improvement",
      title: "Your recent quiz performance is improving",
      detail: `Accuracy increased from ${input.previousQuizAccuracy}% to ${input.recentQuizAccuracy}% across recent attempts.`,
      href: "/progress",
      priority: "LOW",
    });
  }

  if (!input.topics.some((topic) => deriveTopicMastery(topic).totalEvents >= 5)) {
    recommendations.push({
      id: "build-baseline",
      title: "Build a learning baseline",
      detail: "Complete a quiz or review a few flashcards. We need at least five checks before identifying weak topics.",
      href: "/study",
      priority: "LOW",
    });
  }

  return recommendations.slice(0, 8);
}
