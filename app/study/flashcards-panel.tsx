"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  readApiError,
  SourceReferences,
  type StudyDocument,
  waitForStudyJob,
} from "./study-shared";
import { AI_STUDY_GENERATION_ENABLED } from "@/lib/study-materials/feature-flags";
import { ConfirmDialog, FeedbackSnackbar } from "../components/feedback";

type Deck = { id: string; name: string; _count?: { cards: number } };
type Flashcard = {
  id: string;
  question: string;
  answer: string;
  topic: string;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  favorite: boolean;
  deckId: string | null;
  sourceRefs: unknown;
};
type DeleteTarget =
  | { type: "deck"; deck: Deck }
  | { type: "card"; card: Flashcard };

export function FlashcardsPanel({
  documents,
  selectedDocumentIds,
  initialTopic = "",
}: {
  documents: StudyDocument[];
  selectedDocumentIds: string[];
  initialTopic?: string;
}) {
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [decks, setDecks] = useState<Deck[]>([]);
  const [deckFilter, setDeckFilter] = useState("");
  const [favoriteFilter, setFavoriteFilter] = useState(false);
  const [deckId, setDeckId] = useState("");
  const [topic, setTopic] = useState("");
  const [topicFilter, setTopicFilter] = useState(initialTopic);
  const [count, setCount] = useState("10");
  const [deckName, setDeckName] = useState("");
  const [editing, setEditing] = useState<Flashcard | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notification, setNotification] = useState<{
    message: string;
    severity: "success" | "error";
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const visibleCards = topicFilter
    ? cards.filter((card) =>
        card.topic.toLocaleLowerCase().includes(topicFilter.toLocaleLowerCase()),
      )
    : cards;

  async function refresh() {
    const query = new URLSearchParams();
    if (deckFilter) query.set("deckId", deckFilter);
    if (favoriteFilter) query.set("favorite", "true");
    const [cardsResponse, decksResponse] = await Promise.all([
      fetch(`/api/study/flashcards?${query}`),
      fetch("/api/study/decks"),
    ]);
    if (!cardsResponse.ok)
      throw new Error(
        await readApiError(cardsResponse, "Unable to load flashcards."),
      );
    if (!decksResponse.ok)
      throw new Error(
        await readApiError(decksResponse, "Unable to load decks."),
      );
    const [cardsData, decksData] = await Promise.all([
      cardsResponse.json() as Promise<{ cards: Flashcard[] }>,
      decksResponse.json() as Promise<{ decks: Deck[] }>,
    ]);
    setCards(cardsData.cards);
    setDecks(decksData.decks);
  }

  useEffect(() => {
    let active = true;
    const query = new URLSearchParams();
    if (deckFilter) query.set("deckId", deckFilter);
    if (favoriteFilter) query.set("favorite", "true");
    Promise.all([
      fetch(`/api/study/flashcards?${query}`),
      fetch("/api/study/decks"),
    ])
      .then(async ([cardsResponse, decksResponse]) => {
        if (!cardsResponse.ok) {
          throw new Error(
            await readApiError(cardsResponse, "Unable to load flashcards."),
          );
        }
        if (!decksResponse.ok) {
          throw new Error(
            await readApiError(decksResponse, "Unable to load decks."),
          );
        }
        const [cardsData, decksData] = await Promise.all([
          cardsResponse.json() as Promise<{ cards: Flashcard[] }>,
          decksResponse.json() as Promise<{ decks: Deck[] }>,
        ]);
        if (active) {
          setCards(cardsData.cards);
          setDecks(decksData.decks);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Unable to load flashcards.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [deckFilter, favoriteFilter]);

  async function createDeck(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const response = await fetch("/api/study/decks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: deckName }),
    });
    if (!response.ok) {
      setError(await readApiError(response, "Unable to create deck."));
      return;
    }
    const data = (await response.json()) as { deck: Deck };
    setDecks((current) => [...current, data.deck]);
    setDeckId(data.deck.id);
    setDeckName("");
  }

  async function renameDeck(deck: Deck) {
    const name = window.prompt("Deck name", deck.name)?.trim();
    if (!name || name === deck.name) return;
    const response = await fetch(`/api/study/decks/${deck.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (!response.ok) {
      setError(await readApiError(response, "Unable to rename deck."));
      return;
    }
    await refresh();
  }

  async function removeDeck(deck: Deck) {
    setDeleting(true);
    try {
      const response = await fetch(`/api/study/decks/${deck.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        throw new Error(await readApiError(response, "Unable to delete deck."));
      }
      if (deckFilter === deck.id) setDeckFilter("");
      if (deckId === deck.id) setDeckId("");
      await refresh();
      setDeleteTarget(null);
      setNotification({
        message: "Deck deleted. Its flashcards were kept.",
        severity: "success",
      });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Unable to delete deck.";
      setError(message);
      setNotification({ message, severity: "error" });
    } finally {
      setDeleting(false);
    }
  }

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedDocumentIds.length) {
      setError("Select at least one processed source document.");
      return;
    }
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/study/flashcards/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentIds: selectedDocumentIds,
          count: Number(count),
          ...(topic.trim() ? { topic: topic.trim() } : {}),
          deckId: deckId || null,
        }),
      });
      if (!response.ok)
        throw new Error(
          await readApiError(response, "Flashcard generation failed."),
        );
      const { jobId } = (await response.json()) as { jobId: string };
      await waitForStudyJob(jobId);
      await refresh();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Flashcard generation failed.",
      );
    } finally {
      setPending(false);
    }
  }

  async function createManualCard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/study/flashcards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: formData.get("question"),
          answer: formData.get("answer"),
          topic: formData.get("cardTopic"),
          difficulty: formData.get("difficulty"),
          deckId: formData.get("cardDeck") || null,
        }),
      });
      if (!response.ok)
        throw new Error(
          await readApiError(response, "Unable to create flashcard."),
        );
      form.reset();
      await refresh();
      setNotification({ message: "Flashcard created.", severity: "success" });
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to create flashcard.",
      );
    } finally {
      setPending(false);
    }
  }

  async function saveCard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const form = event.currentTarget;
    const formData = new FormData(form);
    const response = await fetch(`/api/study/flashcards/${editing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: formData.get("question"),
        answer: formData.get("answer"),
        topic: formData.get("cardTopic"),
        difficulty: formData.get("difficulty"),
        deckId: formData.get("cardDeck") || null,
      }),
    });
    if (!response.ok) {
      setError(await readApiError(response, "Unable to save flashcard."));
      return;
    }
    setEditing(null);
    await refresh();
  }

  async function toggleFavorite(card: Flashcard) {
    const response = await fetch(`/api/study/flashcards/${card.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ favorite: !card.favorite }),
    });
    if (!response.ok) {
      setError(await readApiError(response, "Unable to update favorite."));
      return;
    }
    setCards((current) =>
      favoriteFilter
        ? current.filter((item) => item.id !== card.id)
        : current.map((item) =>
            item.id === card.id ? { ...item, favorite: !item.favorite } : item,
          ),
    );
  }

  async function removeCard(card: Flashcard) {
    setDeleting(true);
    try {
      const response = await fetch(`/api/study/flashcards/${card.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        throw new Error(await readApiError(response, "Unable to delete flashcard."));
      }
      setCards((current) => current.filter((item) => item.id !== card.id));
      setDeleteTarget(null);
      setNotification({ message: "Flashcard deleted.", severity: "success" });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Unable to delete flashcard.";
      setError(message);
      setNotification({ message, severity: "error" });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5">
      {AI_STUDY_GENERATION_ENABLED ? (
      <section className="border border-border bg-card p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Generate flashcards</h2>
        <form
          onSubmit={generate}
          className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          <label className="grid gap-1 text-sm">
            Number of cards
            <input
              type="number"
              min="1"
              max="30"
              value={count}
              onChange={(event) => setCount(event.target.value)}
              className="rounded-lg border border-border bg-sidebar px-3 py-2"
            />
          </label>
          <label className="grid gap-1 text-sm">
            Topic (optional)
            <input
              value={topic}
              onChange={(event) => setTopic(event.target.value)}
              maxLength={120}
              placeholder="Focus on a concept"
              className="rounded-lg border border-border bg-sidebar px-3 py-2"
            />
          </label>
          <label className="grid gap-1 text-sm">
            Add to deck
            <select
              value={deckId}
              onChange={(event) => setDeckId(event.target.value)}
              className="rounded-lg border border-border bg-sidebar px-3 py-2"
            >
              <option value="">No deck</option>
              {decks.map((deck) => (
                <option key={deck.id} value={deck.id}>
                  {deck.name}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-end">
            <button
              disabled={pending || !selectedDocumentIds.length}
              className="w-full rounded-lg bg-primary px-4 py-2 font-semibold text-on-primary disabled:opacity-50"
            >
              {pending ? "Generating..." : "Generate cards"}
            </button>
          </div>
          <p className="text-xs text-muted sm:col-span-2 lg:col-span-4">
            {selectedDocumentIds.length} selected source document(s):{" "}
            {documents
              .filter((document) => selectedDocumentIds.includes(document.id))
              .map((document) => document.title)
              .join(", ") || "none"}
          </p>
        </form>
      </section>
      ) : (
        <p role="status" className="border border-border bg-card p-4 text-sm text-secondary-text">
          AI flashcard generation is temporarily paused while we improve generation speed. You can still create cards manually, manage decks, and review saved cards.
        </p>
      )}

      <section className=" border border-border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Decks</h2>
            <p className="mt-1 text-sm text-secondary-text">
              Organize your cards into reusable collections.
            </p>
          </div>
          <form
            onSubmit={(event) => void createDeck(event)}
            className="flex gap-2"
          >
            <input
              required
              value={deckName}
              onChange={(event) => setDeckName(event.target.value)}
              maxLength={100}
              placeholder="New deck name"
              className="w-44 rounded-lg border border-border bg-sidebar px-3 py-2 text-sm"
            />
            <button className="rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-secondary">
              Create deck
            </button>
          </form>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {decks.map((deck) => (
            <div
              key={deck.id}
              className="flex items-center gap-1 rounded-full border border-border px-3 py-1 text-sm"
            >
              <button
                onClick={() =>
                  setDeckFilter(deckFilter === deck.id ? "" : deck.id)
                }
                className={
                  deckFilter === deck.id ? "font-semibold text-primary" : ""
                }
              >
                {deck.name}{" "}
                <span className="text-muted">{deck._count?.cards ?? ""}</span>
              </button>
              <button
                onClick={() => void renameDeck(deck)}
                aria-label={`Rename ${deck.name}`}
                className="px-1 text-muted hover:text-foreground"
              >
                Edit
              </button>
              <button
                onClick={() => setDeleteTarget({ type: "deck", deck })}
                aria-label={`Delete ${deck.name}`}
                className="px-1 text-error"
              >
                ×
              </button>
            </div>
          ))}
          {!decks.length && (
            <p className="text-sm text-secondary-text">No decks yet.</p>
          )}
        </div>
      </section>

      <details className=" border border-border bg-card p-5 sm:p-6">
        <summary className="cursor-pointer font-semibold">
          Create a flashcard manually
        </summary>
        <form
          onSubmit={(event) => void createManualCard(event)}
          className="mt-4 grid gap-3 md:grid-cols-2"
        >
          <label className="grid gap-1 text-sm md:col-span-2">
            Question
            <input
              name="question"
              required
              minLength={3}
              maxLength={1000}
              className="rounded-lg border border-border bg-sidebar px-3 py-2"
            />
          </label>
          <label className="grid gap-1 text-sm md:col-span-2">
            Answer
            <textarea
              name="answer"
              required
              maxLength={3000}
              rows={3}
              className="rounded-lg border border-border bg-sidebar px-3 py-2"
            />
          </label>
          <label className="grid gap-1 text-sm">
            Topic
            <input
              name="cardTopic"
              required
              maxLength={120}
              className="rounded-lg border border-border bg-sidebar px-3 py-2"
            />
          </label>
          <label className="grid gap-1 text-sm">
            Difficulty
            <select
              name="difficulty"
              defaultValue="MEDIUM"
              className="rounded-lg border border-border bg-sidebar px-3 py-2"
            >
              <option value="EASY">Easy</option>
              <option value="MEDIUM">Medium</option>
              <option value="HARD">Hard</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            Deck
            <select
              name="cardDeck"
              defaultValue=""
              className="rounded-lg border border-border bg-sidebar px-3 py-2"
            >
              <option value="">No deck</option>
              {decks.map((deck) => (
                <option key={deck.id} value={deck.id}>
                  {deck.name}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-end">
            <button
              disabled={pending}
              className="rounded-lg bg-primary px-4 py-2 font-semibold text-on-primary disabled:opacity-50"
            >
              Save flashcard
            </button>
          </div>
        </form>
      </details>

      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">
            {favoriteFilter ? "Favorite flashcards" : "Your flashcards"}
          </h2>
          <div className="flex items-center gap-3">
            <input
              value={topicFilter}
              onChange={(event) => setTopicFilter(event.target.value)}
              placeholder="Filter by topic"
              className="w-40 border border-border bg-card px-3 py-2 text-sm"
              aria-label="Filter flashcards by topic"
            />
            <select
              value={deckFilter}
              onChange={(event) => setDeckFilter(event.target.value)}
              className="rounded-lg border border-border bg-card px-3 py-2 text-sm"
            >
              <option value="">All decks and unassigned</option>
              {decks.map((deck) => (
                <option key={deck.id} value={deck.id}>
                  {deck.name}
                </option>
              ))}
            </select>
            <button
              onClick={() => setFavoriteFilter((current) => !current)}
              className={`rounded-lg border border-border px-3 py-2 text-sm ${favoriteFilter ? "bg-secondary text-primary" : "bg-card"}`}
            >
              {favoriteFilter ? "Show all" : "Favorites"}
            </button>
          </div>
        </div>
        {error && (
          <p className="mt-3 rounded-lg bg-error-surface px-4 py-3 text-sm text-error">
            {error}
          </p>
        )}
        {loading ? (
          <p className="mt-4 text-sm text-secondary-text">
            Loading flashcards...
          </p>
        ) : !visibleCards.length ? (
          <div className="mt-4   border border-dashed border-border bg-card px-6 py-10 text-center text-sm text-secondary-text">
            No flashcards match this view. Generate cards from selected
            documents or create one manually.
          </div>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {visibleCards.map((card) => (
              <article
                key={card.id}
                className="rounded-2xl border border-border bg-card p-5"
              >
                {editing?.id === card.id ? (
                  <form
                    onSubmit={(event) => void saveCard(event)}
                    className="grid gap-3"
                  >
                    <label className="grid gap-1 text-sm">
                      Question
                      <textarea
                        name="question"
                        defaultValue={card.question}
                        required
                        maxLength={1000}
                        className="rounded-lg border border-border bg-sidebar px-3 py-2"
                      />
                    </label>
                    <label className="grid gap-1 text-sm">
                      Answer
                      <textarea
                        name="answer"
                        defaultValue={card.answer}
                        required
                        maxLength={3000}
                        className="rounded-lg border border-border bg-sidebar px-3 py-2"
                      />
                    </label>
                    <label className="grid gap-1 text-sm">
                      Topic
                      <input
                        name="cardTopic"
                        defaultValue={card.topic}
                        required
                        maxLength={120}
                        className="rounded-lg border border-border bg-sidebar px-3 py-2"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <select
                        name="difficulty"
                        defaultValue={card.difficulty}
                        className="rounded-lg border border-border bg-sidebar px-3 py-2"
                      >
                        <option value="EASY">Easy</option>
                        <option value="MEDIUM">Medium</option>
                        <option value="HARD">Hard</option>
                      </select>
                      <select
                        name="cardDeck"
                        defaultValue={card.deckId ?? ""}
                        className="rounded-lg border border-border bg-sidebar px-3 py-2"
                      >
                        <option value="">No deck</option>
                        {decks.map((deck) => (
                          <option key={deck.id} value={deck.id}>
                            {deck.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex gap-2">
                      <button className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-on-primary">
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditing(null)}
                        className="rounded-lg border border-border px-3 py-2 text-sm"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs uppercase tracking-wide text-primary">
                          {card.topic} · {card.difficulty.toLowerCase()}
                        </p>
                        <h3 className="mt-2 font-semibold">{card.question}</h3>
                      </div>
                      <button
                        onClick={() => void toggleFavorite(card)}
                        aria-label={
                          card.favorite ? "Remove favorite" : "Add favorite"
                        }
                        className={`text-xl ${card.favorite ? "text-accent" : "text-muted"}`}
                      >
                        {card.favorite ? "★" : "☆"}
                      </button>
                    </div>
                    <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-secondary-text">
                      {card.answer}
                    </p>
                    <SourceReferences sources={card.sourceRefs} />
                    <div className="mt-4 flex justify-end gap-2 border-t border-border pt-3">
                      <button
                        onClick={() => setEditing(card)}
                        className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-secondary"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => setDeleteTarget({ type: "card", card })}
                        className="rounded-lg border border-border px-3 py-1.5 text-sm text-error hover:bg-error-surface"
                      >
                        Delete
                      </button>
                    </div>
                  </>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={deleteTarget?.type === "deck" ? "Delete deck?" : "Delete flashcard?"}
        description={
          deleteTarget?.type === "deck" ? (
            <>
              Delete <strong>{deleteTarget.deck.name}</strong>? Its flashcards
              will be kept and moved out of the deck.
            </>
          ) : (
            <>Permanently delete <strong>{deleteTarget?.type === "card" ? deleteTarget.card.question : ""}</strong> and its review history?</>
          )
        }
        pending={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget?.type === "deck") void removeDeck(deleteTarget.deck);
          if (deleteTarget?.type === "card") void removeCard(deleteTarget.card);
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
