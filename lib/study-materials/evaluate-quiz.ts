type AnswerableQuestion = {
  id: string;
  prompt: string;
  correctAnswer: string;
  explanation: string;
};

function normalizeAnswer(value: string) {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase();
}

export function evaluateQuizAnswers(
  questions: AnswerableQuestion[],
  answers: Record<string, string>,
) {
  const knownIds = new Set(questions.map((question) => question.id));
  if (Object.keys(answers).some((questionId) => !knownIds.has(questionId))) {
    throw new Error("Answers include questions that do not belong to this quiz.");
  }

  const results = questions.map((question) => {
    const answer = answers[question.id]?.trim() ?? "";
    const isCorrect =
      answer.length > 0 &&
      normalizeAnswer(answer) === normalizeAnswer(question.correctAnswer);
    return {
      questionId: question.id,
      prompt: question.prompt,
      answer,
      correctAnswer: question.correctAnswer,
      explanation: question.explanation,
      isCorrect,
    };
  });
  const correctCount = results.filter((result) => result.isCorrect).length;

  return {
    score: Math.round((correctCount / questions.length) * 100),
    total: questions.length,
    results,
  };
}
