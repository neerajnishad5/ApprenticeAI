"use client";

import { FormEvent, useEffect, useState } from "react";
import { readApiError } from "./study-shared";

export type EditableQuestion = {
  id: string;
  type: string;
  prompt: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  topic: string;
  difficulty: string;
};

export type EditableQuiz = { id: string; title: string; questions: EditableQuestion[] };

const questionTypes = [
  ["MULTIPLE_CHOICE", "Multiple choice"],
  ["TRUE_FALSE", "True / false"],
  ["FILL_IN_BLANK", "Fill in the blank"],
  ["SHORT_ANSWER", "Short answer"],
  ["SCENARIO_BASED", "Scenario-based"],
  ["CODE_BASED", "Code-based"],
  ["INTERVIEW_STYLE", "Interview-style"],
] as const;

export function QuizEditor({
  quizId,
  onCancel,
  onSave,
}: {
  quizId: string;
  onCancel: () => void;
  onSave: (quiz: EditableQuiz) => Promise<string | null>;
}) {
  const [quiz, setQuiz] = useState<EditableQuiz | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/study/quizzes/${quizId}/edit`)
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(await readApiError(response, "Unable to load quiz for editing."));
        }
        return (await response.json()) as { quiz: EditableQuiz };
      })
      .then((data) => {
        if (active) setQuiz(data.quiz);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to load quiz.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [quizId]);

  function updateQuestion(
    index: number,
    update: Partial<EditableQuestion>,
  ) {
    setQuiz((current) =>
      current
        ? {
            ...current,
            questions: current.questions.map((question, itemIndex) =>
              itemIndex === index ? { ...question, ...update } : question,
            ),
          }
        : current,
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!quiz) return;
    setPending(true);
    setError("");
    try {
      const saveError = await onSave(quiz);
      if (saveError) setError(saveError);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save quiz.");
    } finally {
      setPending(false);
    }
  }

  if (loading) return <p className="mt-5 text-sm text-secondary-text">Loading quiz editor...</p>;
  if (!quiz) {
    return (
      <div className="mt-5">
        {error && <p className="bg-error-surface px-4 py-3 text-sm text-error">{error}</p>}
        <button onClick={onCancel} className="mt-3 border border-border px-3 py-2 text-sm">Back to quiz</button>
      </div>
    );
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="mt-5 space-y-5">
      {error && <p className="bg-error-surface px-4 py-3 text-sm text-error">{error}</p>}
      <label className="grid gap-1 text-sm font-medium">
        Quiz title
        <input
          required
          minLength={2}
          maxLength={200}
          value={quiz.title}
          onChange={(event) => setQuiz((current) => current ? { ...current, title: event.target.value } : current)}
          className="border border-border bg-sidebar px-3 py-2"
        />
      </label>

      {quiz.questions.map((question, index) => (
        <fieldset key={question.id} className="space-y-3 border border-border p-4">
          <legend className="px-2 text-sm font-semibold">Question {index + 1}</legend>
          <label className="grid gap-1 text-sm">
            Question type
            <select
              value={question.type}
              onChange={(event) => updateQuestion(index, { type: event.target.value })}
              className="border border-border bg-sidebar px-3 py-2"
            >
              {questionTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            Prompt
            <textarea required minLength={5} maxLength={2000} rows={3} value={question.prompt} onChange={(event) => updateQuestion(index, { prompt: event.target.value })} className="border border-border bg-sidebar px-3 py-2" />
          </label>
          {question.type === "MULTIPLE_CHOICE" && (
            <label className="grid gap-1 text-sm">
              Options (one per line)
              <textarea
                required
                rows={4}
                value={question.options.join("\n")}
                onChange={(event) => updateQuestion(index, { options: event.target.value.split("\n").map((option) => option.trim()).filter(Boolean) })}
                className="border border-border bg-sidebar px-3 py-2"
              />
            </label>
          )}
          <label className="grid gap-1 text-sm">
            Correct answer
            {question.type === "TRUE_FALSE" ? (
              <select value={question.correctAnswer} onChange={(event) => updateQuestion(index, { correctAnswer: event.target.value })} className="border border-border bg-sidebar px-3 py-2">
                <option value="True">True</option>
                <option value="False">False</option>
              </select>
            ) : (
              <input required maxLength={2000} value={question.correctAnswer} onChange={(event) => updateQuestion(index, { correctAnswer: event.target.value })} className="border border-border bg-sidebar px-3 py-2" />
            )}
          </label>
          <label className="grid gap-1 text-sm">
            Explanation
            <textarea required maxLength={2000} rows={2} value={question.explanation} onChange={(event) => updateQuestion(index, { explanation: event.target.value })} className="border border-border bg-sidebar px-3 py-2" />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm">
              Topic
              <input required maxLength={120} value={question.topic} onChange={(event) => updateQuestion(index, { topic: event.target.value })} className="border border-border bg-sidebar px-3 py-2" />
            </label>
            <label className="grid gap-1 text-sm">
              Difficulty
              <select value={question.difficulty} onChange={(event) => updateQuestion(index, { difficulty: event.target.value })} className="border border-border bg-sidebar px-3 py-2">
                <option value="EASY">Easy</option>
                <option value="MEDIUM">Medium</option>
                <option value="HARD">Hard</option>
              </select>
            </label>
          </div>
        </fieldset>
      ))}

      <div className="flex flex-wrap gap-2">
        <button disabled={pending} className="bg-primary px-4 py-2 font-semibold text-on-primary disabled:opacity-50">
          {pending ? "Saving..." : "Save quiz changes"}
        </button>
        <button type="button" onClick={onCancel} disabled={pending} className="border border-border px-4 py-2">
          Cancel
        </button>
      </div>
    </form>
  );
}
