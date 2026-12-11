"use client";

import { useEffect, useRef, useState } from "react";
import { readApiError, SourceReferences } from "./study-shared";

type DueCard = {
  id: string;
  question: string;
  answer: string;
  topic: string;
  difficulty: string;
  sourceRefs: unknown;
  nextReviewAt: string;
  intervalDays: number;
  repetitions: number;
  easeFactor: number;
};

type ReviewData = {
  dueCount: number;
  dueCards: DueCard[];
  upcomingCards: { id: string; question: string; topic: string; nextReviewAt: string }[];
  reviewedToday: number;
  reviewedTotal: number;
  totalCards: number;
  completedCards: number;
  dueCardsTruncated: boolean;
};

const ratings = [
  { value: "AGAIN", label: "Again", detail: "Forgot it" },
  { value: "HARD", label: "Hard", detail: "Difficult recall" },
  { value: "GOOD", label: "Good", detail: "Recalled correctly" },
  { value: "EASY", label: "Easy", detail: "Instant recall" },
] as const;

export function FlashcardReviewPanel() {
  const [data, setData] = useState<ReviewData | null>(null);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const viewedAt = useRef<number | null>(null);
  const card = data?.dueCards[index];
  const cardId = card?.id;

  async function refresh() {
    const response = await fetch("/api/study/flashcard-reviews");
    if (!response.ok) throw new Error(await readApiError(response, "Unable to load due cards."));
    const next = (await response.json()) as ReviewData;
    setData(next);
    setIndex(0);
    setRevealed(false);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/study/flashcard-reviews")
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(await readApiError(response, "Unable to load due cards."));
        }
        return (await response.json()) as ReviewData;
      })
      .then((next) => {
        if (active) {
          setData(next);
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to load due cards.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (cardId) viewedAt.current = Date.now();
  }, [cardId]);

  async function review(rating: (typeof ratings)[number]["value"]) {
    if (!card || pending || !revealed) return;
    const reviewStart = viewedAt.current;
    if (reviewStart === null) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/study/flashcard-reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cardId: card.id,
          rating,
          reviewStartedAt: new Date(reviewStart).toISOString(),
        }),
      });
      if (!response.ok) throw new Error(await readApiError(response, "Unable to save review."));
      if ((data?.dueCards.length ?? 0) > 1) {
        setRevealed(false);
        setData((current) =>
          current
            ? {
                ...current,
                dueCount: Math.max(0, current.dueCount - 1),
                reviewedToday: current.reviewedToday + 1,
                reviewedTotal: current.reviewedTotal + 1,
                dueCards: current.dueCards.filter((item) => item.id !== card.id),
              }
            : current,
        );
        setIndex(0);
      } else {
        await refresh();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save review.");
    } finally {
      setPending(false);
    }
  }

  if (loading) return <p className="text-sm text-secondary-text">Loading review queue...</p>;

  return (
    <div className="space-y-5">
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Metric label="Due now" value={data?.dueCount ?? 0} />
        <Metric label="Reviewed today" value={data?.reviewedToday ?? 0} />
          <Metric label="Completed cards" value={data?.completedCards ?? 0} />
        <Metric label="Total reviewed" value={data?.reviewedTotal ?? 0} />
        <Metric label="Cards in library" value={data?.totalCards ?? 0} />
      </section>

      {error && <p className="bg-error-surface px-4 py-3 text-sm text-error">{error}</p>}

      {card ? (
        <section className="border border-border bg-card p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-primary">{card.topic} · {card.difficulty.toLowerCase()}</p>
            <p className="text-xs text-secondary-text">
              Card {index + 1} of {data?.dueCards.length}
              {data?.dueCardsTruncated ? " (first 100 due)" : ""}
            </p>
          </div>
          <h2 className="mt-6 text-xl font-semibold leading-8">{card.question}</h2>
          {revealed ? (
            <div className="mt-6 border-l-2 border-primary bg-sidebar px-4 py-3">
              <p className="whitespace-pre-wrap leading-7">{card.answer}</p>
            </div>
          ) : (
            <button
              onClick={() => setRevealed(true)}
              className="mt-6 border border-border px-4 py-2 text-sm font-medium hover:bg-secondary"
            >
              Reveal answer
            </button>
          )}
          {revealed && (
            <>
              <SourceReferences sources={card.sourceRefs} />
              <p className="mt-6 text-sm font-medium">How well did you remember?</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-4">
                {ratings.map((rating) => (
                  <button
                    key={rating.value}
                    disabled={pending}
                    onClick={() => void review(rating.value)}
                    className="border border-border px-3 py-3 text-left hover:bg-secondary disabled:opacity-50"
                  >
                    <span className="block font-semibold">{rating.label}</span>
                    <span className="mt-1 block text-xs text-secondary-text">{rating.detail}</span>
                  </button>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted">
                Current interval: {card.intervalDays} day(s) · Repetitions: {card.repetitions} · Ease: {card.easeFactor.toFixed(2)}
              </p>
            </>
          )}
        </section>
      ) : (
        <section className="border border-border bg-card px-6 py-10 text-center">
          <h2 className="text-lg font-semibold">You’re all caught up</h2>
          <p className="mt-2 text-sm text-secondary-text">
            {data?.totalCards
              ? "No cards are due right now. Check the upcoming schedule below."
              : "Create or generate flashcards to start spaced repetition."}
          </p>
        </section>
      )}

      <section className="border border-border bg-card p-5">
        <h2 className="font-semibold">Upcoming cards · next 7 days</h2>
        {data?.upcomingCards.length ? (
          <ul className="mt-3 divide-y divide-border">
            {data.upcomingCards.map((upcoming) => (
              <li key={upcoming.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                <span>{upcoming.question}<span className="ml-2 text-xs text-secondary-text">· {upcoming.topic}</span></span>
                <time className="text-xs text-secondary-text">{new Date(upcoming.nextReviewAt).toLocaleDateString()}</time>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-secondary-text">No cards are scheduled for the next week.</p>
        )}
      </section>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="border border-border bg-card p-4">
      <p className="text-xs uppercase tracking-wide text-secondary-text">{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
    </div>
  );
}
