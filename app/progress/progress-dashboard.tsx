"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ThemeToggle } from "../theme-provider";

type ProgressData = {
  generatedAt: string;
  timezone: string;
  overview: {
    currentStreak: number;
    longestStreak: number;
    minutesThisWeek: number;
    activityDaysThisWeek: number;
    dueCards: number;
    upcomingCards: number;
    reviewedToday: number;
    totalCards: number;
    cardsNeedingRevision: number;
    quizAccuracy: number | null;
    quizAttempts: number;
    completedCards: number;
  };
  weeklyActivity: {
    day: string;
    label: string;
    minutes: number;
    activities: number;
    flashcardsReviewed: number;
    quizzesTaken: number;
  }[];
  quizTrend: { attempt: number; date: string; accuracy: number }[];
  topics: {
    id: string;
    topic: string;
    totalQuestionsAttempted: number;
    correctAnswers: number;
    incorrectAnswers: number;
    flashcardsReviewed: number;
    flashcardsAgain: number;
    lastStudiedAt: string;
    masteryScore: number;
    confidenceLevel: "LOW" | "MEDIUM" | "HIGH";
    evidenceCount: number;
    isWeak: boolean;
  }[];
  recommendations: {
    id: string;
    title: string;
    detail: string;
    href: string;
    priority: "HIGH" | "MEDIUM" | "LOW";
  }[];
};

export function ProgressDashboard() {
  const [data, setData] = useState<ProgressData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [aiRecommendations, setAiRecommendations] = useState<
    ProgressData["recommendations"] | null
  >(null);
  const [recommendationsPending, setRecommendationsPending] = useState(false);
  const [recommendationsError, setRecommendationsError] = useState("");

  async function generateRecommendations() {
    setRecommendationsPending(true);
    setRecommendationsError("");
    try {
      const response = await fetch("/api/study/recommendations", {
        method: "POST",
      });
      const body = (await response.json().catch(() => null)) as
        | { recommendations?: ProgressData["recommendations"]; error?: string }
        | null;
      if (!response.ok) {
        throw new Error(body?.error ?? "Unable to generate recommendations.");
      }
      setAiRecommendations(body?.recommendations ?? []);
    } catch (cause) {
      setRecommendationsError(
        cause instanceof Error ? cause.message : "Unable to generate recommendations.",
      );
    } finally {
      setRecommendationsPending(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/study/progress")
      .then(async (response) => {
        const body = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        if (!response.ok) throw new Error(body?.error ?? "Unable to load progress.");
        return body as unknown as ProgressData;
      })
      .then((progress) => {
        if (active) setData(progress);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Unable to load progress.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-7xl">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-primary">Insights</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Learning progress</h1>
          <p className="mt-2 text-sm text-secondary-text">
            Progress is calculated from your real quiz attempts and flashcard reviews.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <ThemeToggle />
          <Link href="/study" className="text-sm text-secondary-text hover:text-foreground">Study</Link>
          <Link href="/dashboard" className="text-sm text-secondary-text hover:text-foreground">Dashboard</Link>
        </div>
      </header>

      {error && <p className="mt-6 bg-error-surface px-4 py-3 text-sm text-error">{error}</p>}
      {loading ? (
        <p className="mt-8 text-sm text-secondary-text">Loading actual learning activity...</p>
      ) : data ? (
        <>
          <section className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Metric label="Current streak" value={`${data.overview.currentStreak} days`} detail={`Longest: ${data.overview.longestStreak} days`} />
            <Metric label="Study time this week" value={`${data.overview.minutesThisWeek} min`} detail={`${data.overview.activityDaysThisWeek} active days`} />
            <Metric label="Flashcards due" value={data.overview.dueCards} detail={`${data.overview.reviewedToday} reviewed today`} link="/study?tab=review" />
            <Metric label="Recent quiz accuracy" value={data.overview.quizAccuracy === null ? "—" : `${data.overview.quizAccuracy}%`} detail={`${data.overview.quizAttempts} recent attempts`} />
          </section>

          <section className="mt-6 grid gap-5 xl:grid-cols-2">
            <div className="border border-border bg-card p-5">
              <h2 className="font-semibold">Weekly study activity</h2>
              <p className="mt-1 text-xs text-secondary-text">Tracked minutes per UTC day from quiz and flashcard activity.</p>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.weeklyActivity} margin={{ top: 8, right: 12, bottom: 4, left: -18 }}>
                    <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                    <XAxis dataKey="label" stroke="var(--secondary-text)" tickLine={false} axisLine={false} />
                    <YAxis stroke="var(--secondary-text)" tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip contentStyle={{ background: "var(--card)", borderColor: "var(--border)", color: "var(--foreground)" }} />
                    <Bar dataKey="minutes" name="Study minutes" fill="var(--primary)" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap gap-4 border-t border-border pt-3 text-xs text-secondary-text">
                <span>Flashcards reviewed: {data.weeklyActivity.reduce((sum, day) => sum + day.flashcardsReviewed, 0)}</span>
                <span>Quizzes taken: {data.weeklyActivity.reduce((sum, day) => sum + day.quizzesTaken, 0)}</span>
              </div>
            </div>

            <div className="border border-border bg-card p-5">
              <h2 className="font-semibold">Quiz accuracy trend</h2>
              <p className="mt-1 text-xs text-secondary-text">Latest saved quiz attempts, oldest to newest.</p>
              <div className="mt-4 h-64">
                {data.quizTrend.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.quizTrend} margin={{ top: 8, right: 12, bottom: 4, left: -18 }}>
                      <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                      <XAxis dataKey="attempt" stroke="var(--secondary-text)" tickLine={false} axisLine={false} />
                      <YAxis domain={[0, 100]} stroke="var(--secondary-text)" tickLine={false} axisLine={false} unit="%" />
                      <Tooltip
                        labelFormatter={(value) => `Attempt ${value}`}
                        formatter={(value) => [`${value}%`, "Accuracy"]}
                        contentStyle={{ background: "var(--card)", borderColor: "var(--border)", color: "var(--foreground)" }}
                      />
                      <Line type="monotone" dataKey="accuracy" name="Accuracy" stroke="var(--primary)" strokeWidth={2} dot={{ fill: "var(--accent)" }} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-sm text-secondary-text">
                    Complete a quiz to start an accuracy trend.
                  </div>
                )}
              </div>
            </div>
          </section>

          <section className="mt-6 border border-border bg-card p-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">Topic mastery</h2>
                <p className="mt-1 text-sm text-secondary-text">
                  Weak topics require at least five quiz answers or flashcard checks.
                </p>
              </div>
              <p className="text-xs text-muted">Cards needing revision in the last 30 days: {data.overview.cardsNeedingRevision}</p>
            </div>
            {data.topics.length ? (
              <div className="mt-4 divide-y divide-border">
                {data.topics.map((topic) => (
                  <div key={topic.id} className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_180px_100px] sm:items-center">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-medium">{topic.topic}</h3>
                        {topic.isWeak && <span className="bg-error-surface px-2 py-0.5 text-xs font-medium text-error">Needs revision</span>}
                      </div>
                      <p className="mt-1 text-xs text-secondary-text">
                        {topic.totalQuestionsAttempted} quiz answers · {topic.correctAnswers} correct · {topic.flashcardsReviewed} card reviews · {topic.flashcardsAgain} Again
                      </p>
                    </div>
                    <div>
                      {topic.evidenceCount >= 5 ? (
                        <>
                          <div className="h-2 w-full bg-secondary">
                            <div className="h-2 bg-primary" style={{ width: `${topic.masteryScore}%` }} />
                          </div>
                          <p className="mt-1 text-xs text-secondary-text">{topic.masteryScore}% mastery</p>
                        </>
                      ) : (
                        <p className="text-xs text-secondary-text">Not enough data yet</p>
                      )}
                    </div>
                    <span className="text-xs text-secondary-text">{topic.confidenceLevel.toLowerCase()} confidence</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 border border-dashed border-border px-4 py-8 text-center text-sm text-secondary-text">
                Complete quizzes or review cards to build topic-level learning evidence.
              </p>
            )}
          </section>

          <section className="mt-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold">Personalized recommendations</h2>
                <p className="mt-1 text-sm text-secondary-text">AI suggestions are grounded in your measured progress and link to specific study actions.</p>
              </div>
              <div className="flex items-center gap-4">
                <button
                  onClick={() => void generateRecommendations()}
                  disabled={recommendationsPending}
                  className="border border-border px-3 py-2 text-sm font-medium hover:bg-secondary disabled:opacity-50"
                >
                  {recommendationsPending ? "Thinking..." : "Get AI suggestions"}
                </button>
                <Link href="/study" className="text-sm text-primary hover:underline">Open study tools</Link>
              </div>
            </div>
            {recommendationsError && (
              <p className="mt-3 bg-error-surface px-4 py-3 text-sm text-error">
                {recommendationsError}
              </p>
            )}
            {(aiRecommendations ?? data.recommendations).length ? (
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {(aiRecommendations ?? data.recommendations).map((recommendation) => (
                  <article key={recommendation.id} className="border border-border bg-card p-4">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-medium">{recommendation.title}</h3>
                      <span className="text-xs uppercase tracking-wide text-muted">{recommendation.priority.toLowerCase()}</span>
                    </div>
                    <p className="mt-2 text-sm text-secondary-text">{recommendation.detail}</p>
                    <Link href={recommendation.href} className="mt-3 inline-flex text-sm font-medium text-primary hover:underline">Continue →</Link>
                  </article>
                ))}
              </div>
            ) : (
              <p className="mt-4 border border-border bg-card p-5 text-sm text-secondary-text">
                No recommendations right now. Keep studying and check back after your next quiz or review.
              </p>
            )}
          </section>
          <p className="mt-6 text-right text-xs text-muted">
            Activity dates use {data.timezone}; updated {new Date(data.generatedAt).toLocaleString()}.
          </p>
        </>
      ) : null}
    </div>
  );
}

function Metric({
  label,
  value,
  detail,
  link,
}: {
  label: string;
  value: string | number;
  detail: string;
  link?: string;
}) {
  const content = (
    <div className="h-full border border-border bg-card p-4">
      <p className="text-xs uppercase tracking-wide text-secondary-text">{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
      <p className="mt-1 text-xs text-secondary-text">{detail}</p>
    </div>
  );
  return link ? <Link href={link} className="hover:border-primary">{content}</Link> : content;
}
