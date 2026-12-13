"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { readApiError, SourceReferences, waitForStudyJob } from "./study-shared";
import { EditableQuiz, QuizEditor } from "./quiz-editor";
import { AI_STUDY_GENERATION_ENABLED } from "@/lib/study-materials/feature-flags";
import { ConfirmDialog, FeedbackSnackbar } from "../components/feedback";

type QuizSummary = {
  id: string;
  title: string;
  difficulty: string;
  topic: string | null;
  timeLimitSeconds: number | null;
  _count: { questions: number; attempts: number };
  attempts: {
    id: string;
    score: number;
    correctCount: number;
    total: number;
    submittedAt: string;
  }[];
};

type QuizQuestion = {
  id: string;
  order: number;
  type: string;
  prompt: string;
  options: unknown;
  topic: string;
  difficulty: string;
  sourceRefs: unknown;
};

type QuizDetails = Omit<QuizSummary, "_count"> & {
  questions: QuizQuestion[];
  attempts: {
    id: string;
    score: number;
    correctCount: number;
    total: number;
    submittedAt: string;
  }[];
  sessionId: string;
  startedAt: string;
  expiresAt: string | null;
};

type AttemptResult = {
  questionId: string;
  prompt: string;
  answer: string;
  correctAnswer: string;
  explanation: string;
  isCorrect: boolean;
  gradingFeedback?: string;
};

type QuizAttempt = {
  id: string;
  score: number;
  correctCount: number;
  total: number;
  submittedAt: string;
  results: unknown;
};

const questionTypes = [
  ["MULTIPLE_CHOICE", "Multiple choice"],
  ["TRUE_FALSE", "True / false"],
  ["FILL_IN_BLANK", "Fill in the blank"],
  ["SHORT_ANSWER", "Short answer"],
  ["SCENARIO_BASED", "Scenario-based"],
  ["CODE_BASED", "Code-based"],
  ["INTERVIEW_STYLE", "Interview-style"],
] as const;

function optionsList(options: unknown) {
  return Array.isArray(options)
    ? options.filter((option): option is string => typeof option === "string")
    : [];
}

function attemptResults(attempt: QuizAttempt | null): AttemptResult[] {
  if (!attempt || !Array.isArray(attempt.results)) return [];
  return attempt.results.filter(
    (result): result is AttemptResult =>
      typeof result === "object" &&
      result !== null &&
      "questionId" in result &&
      "prompt" in result &&
      "answer" in result &&
      "correctAnswer" in result &&
      "explanation" in result &&
      "isCorrect" in result &&
      typeof result.questionId === "string" &&
      typeof result.prompt === "string" &&
      typeof result.answer === "string" &&
      typeof result.correctAnswer === "string" &&
      typeof result.explanation === "string" &&
      typeof result.isCorrect === "boolean",
  );
}

export function QuizzesPanel({
  selectedDocumentIds,
  initialTopic = "",
}: {
  selectedDocumentIds: string[];
  initialTopic?: string;
}) {
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [selectedTypes, setSelectedTypes] = useState<string[]>([
    "MULTIPLE_CHOICE",
    "TRUE_FALSE",
  ]);
  const [count, setCount] = useState("10");
  const [difficulty, setDifficulty] = useState("MIXED");
  const [timeLimitMinutes, setTimeLimitMinutes] = useState("0");
  const [topic, setTopic] = useState(initialTopic);
  const [activeQuiz, setActiveQuiz] = useState<QuizDetails | null>(null);
  const [editingQuizId, setEditingQuizId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<QuizSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notification, setNotification] = useState<{
    message: string;
    severity: "success" | "error";
  } | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [sessionId, setSessionId] = useState("");
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [currentAttempt, setCurrentAttempt] = useState<QuizAttempt | null>(null);
  const [history, setHistory] = useState<QuizAttempt[]>([]);
  const [reviewAttempt, setReviewAttempt] = useState<QuizAttempt | null>(null);
  const [pending, setPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const submitRef = useRef<() => void>(() => {});

  async function refreshQuizzes() {
    const response = await fetch("/api/study/quizzes");
    if (!response.ok) throw new Error(await readApiError(response, "Unable to load quizzes."));
    const data = (await response.json()) as { quizzes: QuizSummary[] };
    setQuizzes(data.quizzes);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/study/quizzes")
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(await readApiError(response, "Unable to load quizzes."));
        }
        return (await response.json()) as { quizzes: QuizSummary[] };
      })
      .then((data) => {
        if (active) setQuizzes(data.quizzes);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Unable to load quizzes.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedDocumentIds.length) {
      setError("Select at least one processed source document.");
      return;
    }
    if (!selectedTypes.length) {
      setError("Choose at least one question type.");
      return;
    }
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/study/quizzes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentIds: selectedDocumentIds,
          count: Number(count),
          questionTypes: selectedTypes,
          difficulty,
          topic: topic.trim() || undefined,
          timeLimitSeconds: Number(timeLimitMinutes) > 0 ? Number(timeLimitMinutes) * 60 : null,
        }),
      });
      if (!response.ok) throw new Error(await readApiError(response, "Quiz generation failed."));
      const { jobId } = (await response.json()) as { jobId: string };
      const result = await waitForStudyJob(jobId);
      await refreshQuizzes();
      await openQuiz(result.resourceIds[0]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Quiz generation failed.");
    } finally {
      setPending(false);
    }
  }

  async function openQuiz(id: string) {
    setPending(true);
    setError("");
    try {
      const response = await fetch(`/api/study/quizzes/${id}`);
      if (!response.ok) throw new Error(await readApiError(response, "Unable to open quiz."));
      const data = (await response.json()) as { quiz: QuizDetails };
      setActiveQuiz(data.quiz);
      setSessionId(data.quiz.sessionId);
      setExpiresAt(data.quiz.expiresAt);
      setTimeLeft(data.quiz.timeLimitSeconds);
      setAnswers({});
      setCurrentAttempt(null);
      setReviewAttempt(null);
      setHistory([]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to open quiz.");
    } finally {
      setPending(false);
    }
  }

  const submitAttempt = useCallback(async () => {
    if (!activeQuiz || !sessionId || pending || currentAttempt) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch(`/api/study/quizzes/${activeQuiz.id}/attempts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers, sessionId }),
      });
      if (!response.ok) throw new Error(await readApiError(response, "Unable to submit quiz."));
      const data = (await response.json()) as { attempt: QuizAttempt };
      setCurrentAttempt(data.attempt);
      setReviewAttempt(data.attempt);
      await refreshQuizzes();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to submit quiz.");
    } finally {
      setPending(false);
    }
  }, [activeQuiz, answers, currentAttempt, pending, sessionId]);
  useEffect(() => {
    submitRef.current = () => void submitAttempt();
  }, [submitAttempt]);

  useEffect(() => {
    if (!activeQuiz?.timeLimitSeconds || !expiresAt || currentAttempt) return;
    const updateTime = () => {
      const remaining = Math.max(
        0,
        Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 1000),
      );
      setTimeLeft(remaining);
      if (remaining === 0) submitRef.current();
    };
    updateTime();
    const interval = window.setInterval(updateTime, 1000);
    return () => window.clearInterval(interval);
  }, [activeQuiz, expiresAt, currentAttempt]);

  async function showHistory(quizId: string) {
    const response = await fetch(`/api/study/quizzes/${quizId}/attempts`);
    if (!response.ok) {
      setError(await readApiError(response, "Unable to load attempts."));
      return;
    }
    const data = (await response.json()) as { attempts: QuizAttempt[] };
    setHistory(data.attempts);
  }

  async function removeQuiz(quiz: QuizSummary) {
    setDeleting(true);
    try {
      const response = await fetch(`/api/study/quizzes/${quiz.id}`, { method: "DELETE" });
      if (!response.ok) {
        throw new Error(await readApiError(response, "Unable to delete quiz."));
      }
      setQuizzes((current) => current.filter((item) => item.id !== quiz.id));
      if (activeQuiz?.id === quiz.id) setActiveQuiz(null);
      setDeleteTarget(null);
      setNotification({ message: "Quiz and its attempts deleted.", severity: "success" });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Unable to delete quiz.";
      setError(message);
      setNotification({ message, severity: "error" });
    } finally {
      setDeleting(false);
    }
  }

  async function saveQuiz(quiz: EditableQuiz) {
    const response = await fetch(`/api/study/quizzes/${quiz.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: quiz.title, questions: quiz.questions }),
    });
    if (!response.ok) return readApiError(response, "Unable to save quiz.");
    await refreshQuizzes();
    setEditingQuizId(null);
    return null;
  }

  function toggleType(type: string) {
    setSelectedTypes((current) =>
      current.includes(type)
        ? current.filter((item) => item !== type)
        : [...current, type],
    );
  }

  const visibleAttempt = reviewAttempt ?? currentAttempt;
  const visibleResults = attemptResults(visibleAttempt);
  const resultByQuestion = new Map(visibleResults.map((result) => [result.questionId, result]));
  const historyResults = attemptResults(reviewAttempt);

  return (
    <div className="space-y-5">
      {!activeQuiz && !editingQuizId && (
        <>
          {!AI_STUDY_GENERATION_ENABLED && (
            <p role="status" className="border border-border bg-card p-4 text-sm text-secondary-text">
              AI quiz generation is temporarily paused while we improve generation speed. Your saved quizzes and attempts are still available here.
            </p>
          )}
          {AI_STUDY_GENERATION_ENABLED && (
          <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
            <h2 className="text-lg font-semibold">Create a quiz</h2>
            <p className="mt-1 text-sm text-secondary-text">
              Questions are generated from your selected documents and stored for later review.
            </p>
            <form onSubmit={(event) => void generate(event)} className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="grid gap-1 text-sm">Questions<input type="number" min="1" max="30" value={count} onChange={(event) => setCount(event.target.value)} className="rounded-lg border border-border bg-sidebar px-3 py-2" /></label>
                <label className="grid gap-1 text-sm">Difficulty<select value={difficulty} onChange={(event) => setDifficulty(event.target.value)} className="rounded-lg border border-border bg-sidebar px-3 py-2"><option value="MIXED">Mixed</option><option value="EASY">Easy</option><option value="MEDIUM">Medium</option><option value="HARD">Hard</option></select></label>
                <label className="grid gap-1 text-sm">Time limit in minutes<input type="number" min="0" max="120" value={timeLimitMinutes} onChange={(event) => setTimeLimitMinutes(event.target.value)} className="rounded-lg border border-border bg-sidebar px-3 py-2" /><span className="text-xs text-muted">0 means no time limit</span></label>
                <label className="grid gap-1 text-sm">Focus topic (optional)<input value={topic} onChange={(event) => setTopic(event.target.value)} maxLength={120} className="rounded-lg border border-border bg-sidebar px-3 py-2" /></label>
              </div>
              <fieldset>
                <legend className="text-sm font-medium">Question types</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {questionTypes.map(([value, label]) => (
                    <label key={value} className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm ${selectedTypes.includes(value) ? "border-primary bg-secondary text-primary" : "border-border"}`}>
                      <input type="checkbox" checked={selectedTypes.includes(value)} onChange={() => toggleType(value)} className="sr-only" />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <button disabled={pending || !selectedDocumentIds.length} className="rounded-lg bg-primary px-4 py-2 font-semibold text-on-primary disabled:opacity-50">
                {pending ? "Generating..." : "Generate quiz"}
              </button>
            </form>
          </section>
          )}

          <section>
            <h2 className="text-xl font-semibold">Saved quizzes</h2>
            {error && <p className="mt-3 rounded-lg bg-error-surface px-4 py-3 text-sm text-error">{error}</p>}
            {loading ? (
              <p className="mt-4 text-sm text-secondary-text">Loading quizzes...</p>
            ) : !quizzes.length ? (
              <div className="mt-4 rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center text-sm text-secondary-text">
                Your generated quizzes and past attempts will appear here.
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {quizzes.map((quiz) => (
                  <article key={quiz.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5">
                    <div><h3 className="font-semibold">{quiz.title}</h3><p className="mt-1 text-sm text-secondary-text">{quiz._count.questions} questions · {quiz.difficulty.toLowerCase()} · {quiz._count.attempts} attempts{quiz.topic ? ` · ${quiz.topic}` : ""}</p>{quiz.attempts[0] && <p className="mt-1 text-xs text-primary">Latest: {quiz.attempts[0].correctCount}/{quiz.attempts[0].total} ({quiz.attempts[0].score}%)</p>}</div>
                    <div className="flex gap-2">
                      <button onClick={() => setEditingQuizId(quiz.id)} className="rounded-lg border border-border px-3 py-2 text-sm hover:bg-secondary">Edit</button>
                      <button disabled={pending} onClick={() => void openQuiz(quiz.id)} className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-on-primary disabled:opacity-50">Take quiz</button>
                      <button onClick={() => void showHistory(quiz.id)} className="rounded-lg border border-border px-3 py-2 text-sm hover:bg-secondary">Attempts</button>
                      <button onClick={() => setDeleteTarget(quiz)} className="rounded-lg border border-border px-3 py-2 text-sm text-error hover:bg-error-surface">Delete</button>
                    </div>
                  </article>
                ))}
              </div>
            )}
            {history.length > 0 && (
              <div className="mt-4 rounded-2xl border border-border bg-card p-5">
                <h3 className="font-semibold">Attempt history</h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {history.map((attempt) => (
                    <button key={attempt.id} onClick={() => setReviewAttempt(attempt)} className="rounded-lg border border-border px-3 py-2 text-sm hover:bg-secondary">
                      {attempt.correctCount}/{attempt.total} ({attempt.score}%) · {new Date(attempt.submittedAt).toLocaleString()}
                    </button>
                  ))}
                </div>
                {reviewAttempt && (
                  <div className="mt-4 space-y-3 border-t border-border pt-4">
                    <p className="font-medium">Review: {reviewAttempt.correctCount}/{reviewAttempt.total} ({reviewAttempt.score}%)</p>
                    {historyResults.map((result) => (
                      <div key={result.questionId} className="rounded-lg bg-sidebar p-3 text-sm">
                        <p className="font-medium">{result.prompt}</p>
                        <p className="mt-1">Your answer: {result.answer || "Not answered"} · Correct: {result.correctAnswer}</p>
                        <p className="mt-1 text-secondary-text">{result.explanation}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        </>
      )}

      {editingQuizId && !activeQuiz && (
        <section className="border border-border bg-card p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div>
              <h2 className="text-xl font-semibold">Edit quiz</h2>
              <p className="mt-1 text-sm text-secondary-text">Update the title, prompts, answers, and explanations.</p>
            </div>
            <button onClick={() => setEditingQuizId(null)} className="border border-border px-3 py-2 text-sm">Back to quizzes</button>
          </div>
          <QuizEditor quizId={editingQuizId} onCancel={() => setEditingQuizId(null)} onSave={saveQuiz} />
        </section>
      )}

      {activeQuiz && (
        <section className="rounded-2xl border border-border bg-card p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
            <div><p className="text-sm uppercase tracking-wide text-primary">{activeQuiz.difficulty.toLowerCase()} quiz{activeQuiz.topic ? ` · ${activeQuiz.topic}` : ""}</p><h2 className="mt-1 text-2xl font-bold">{activeQuiz.title}</h2><p className="mt-1 text-sm text-secondary-text">{activeQuiz.questions.length} questions</p></div>
            <div className="flex items-center gap-3">
              {timeLeft !== null && <span className={`rounded-lg px-3 py-2 font-mono font-semibold ${timeLeft <= 30 ? "bg-error-surface text-error" : "bg-secondary text-primary"}`}>{Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, "0")}</span>}
              <button onClick={() => setActiveQuiz(null)} className="rounded-lg border border-border px-3 py-2 text-sm">Exit</button>
            </div>
          </div>

          {error && <p className="mt-4 rounded-lg bg-error-surface px-4 py-3 text-sm text-error">{error}</p>}
          {visibleAttempt && (
            <div className="mt-5 rounded-xl bg-secondary p-4">
              <p className="text-lg font-bold text-primary">Score: {visibleAttempt.correctCount} / {visibleAttempt.total}</p>
              <p className="text-sm text-secondary-text">{visibleAttempt.score}% correct</p>
            </div>
          )}

          <div className="mt-5 space-y-5">
            {activeQuiz.questions.map((question) => {
              const result = resultByQuestion.get(question.id);
              const choices = question.type === "TRUE_FALSE" ? ["True", "False"] : optionsList(question.options);
              return (
                <article key={question.id} className="rounded-xl border border-border p-4 sm:p-5">
                  <div className="flex gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-primary">{question.order}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs uppercase tracking-wide text-muted">{question.type.replaceAll("_", " ").toLowerCase()} · {question.topic}</p>
                      <h3 className="mt-1 font-medium leading-6">{question.prompt}</h3>
                      {result ? (
                        <div className={`mt-3 rounded-lg p-3 text-sm ${result.isCorrect ? "bg-success/10" : "bg-error-surface"}`}>
                          <p>{result.isCorrect ? "Correct" : "Incorrect"} · Your answer: {result.answer || "Not answered"}</p>
                          {!result.isCorrect && <p className="mt-1 font-medium">Correct answer: {result.correctAnswer}</p>}
                          <p className="mt-2 text-secondary-text">{result.explanation}</p>
                          {result.gradingFeedback && (
                            <p className="mt-2 text-secondary-text">{result.gradingFeedback}</p>
                          )}
                          <SourceReferences sources={question.sourceRefs} />
                        </div>
                      ) : choices.length ? (
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          {choices.map((choice) => (
                            <label key={choice} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${answers[question.id] === choice ? "border-primary bg-secondary" : "border-border"}`}>
                              <input type="radio" name={question.id} value={choice} checked={answers[question.id] === choice} onChange={() => setAnswers((current) => ({ ...current, [question.id]: choice }))} disabled={Boolean(currentAttempt)} className="accent-primary" />
                              {choice}
                            </label>
                          ))}
                        </div>
                      ) : (
                        <textarea
                          value={answers[question.id] ?? ""}
                          onChange={(event) => setAnswers((current) => ({ ...current, [question.id]: event.target.value }))}
                          disabled={Boolean(currentAttempt)}
                          rows={question.type === "CODE_BASED" ? 5 : 2}
                          placeholder="Type your answer..."
                          className="mt-3 w-full rounded-lg border border-border bg-sidebar px-3 py-2 font-mono text-sm"
                        />
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {!currentAttempt ? (
            <button disabled={pending} onClick={() => void submitAttempt()} className="mt-5 rounded-lg bg-primary px-5 py-3 font-semibold text-on-primary disabled:opacity-50">
              {pending ? "Submitting..." : "Submit answers"}
            </button>
          ) : (
            <button onClick={() => setActiveQuiz(null)} className="mt-5 rounded-lg bg-primary px-5 py-3 font-semibold text-on-primary">Back to quizzes</button>
          )}
        </section>
      )}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete quiz?"
        description={
          <>
            Permanently delete <strong>{deleteTarget?.title}</strong>, including
            all saved questions and attempt history?
          </>
        }
        pending={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) void removeQuiz(deleteTarget);
        }}
      />
      <FeedbackSnackbar
        open={Boolean(notification)}
        message={notification?.message ?? ""}
        severity={notification?.severity ?? "success"}
        onClose={() => setNotification(null)}
      />
    </div>
  );
}
