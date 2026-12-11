type AnswerableQuestion = {
  id: string;
  type: string;
  prompt: string;
  topic: string;
  correctAnswer: string;
  explanation: string;
};

function normalizeAnswer(value: string) {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase();
}

export function isExactAnswer(answer: string, correctAnswer: string) {
  return normalizeAnswer(answer) === normalizeAnswer(correctAnswer);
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
    return {
      questionId: question.id,
      prompt: question.prompt,
      topic: question.topic,
      answer,
      correctAnswer: question.correctAnswer,
      explanation: question.explanation,
      isCorrect: answer.length > 0 && isExactAnswer(answer, question.correctAnswer),
    };
  });
  const correctCount = results.filter((result) => result.isCorrect).length;

  return {
    score: Math.round((correctCount / questions.length) * 100),
    correctCount,
    total: questions.length,
    results,
  };
}

export function applySemanticGrades(
  results: ReturnType<typeof evaluateQuizAnswers>["results"],
  grades: Array<{ questionId: string; isCorrect: boolean; feedback: string }>,
) {
  const gradeMap = new Map(grades.map((grade) => [grade.questionId, grade]));
  if (gradeMap.size !== grades.length) {
    throw new Error("AI returned duplicate answer evaluations.");
  }
  const knownIds = new Set(results.map((result) => result.questionId));
  if ([...gradeMap.keys()].some((questionId) => !knownIds.has(questionId))) {
    throw new Error("AI evaluated a question that was not submitted.");
  }
  const gradedResults = results.map((result) => {
    const grade = gradeMap.get(result.questionId);
    if (!grade) return result;
    return {
      ...result,
      isCorrect: grade.isCorrect,
      gradingFeedback: grade.feedback,
    };
  });
  const correctCount = gradedResults.filter((result) => result.isCorrect).length;
  return {
    score: Math.round((correctCount / gradedResults.length) * 100),
    correctCount,
    total: gradedResults.length,
    results: gradedResults,
  };
}
