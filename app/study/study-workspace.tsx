"use client";

import { useState } from "react";
import Link from "next/link";
import { ThemeToggle } from "../theme-provider";
import { MaterialsPanel } from "./materials-panel";
import { FlashcardsPanel } from "./flashcards-panel";
import { QuizzesPanel } from "./quizzes-panel";
import type { StudyDocument } from "./study-shared";

const tabs = [
  { id: "materials", label: "Summaries & glossary" },
  { id: "flashcards", label: "Flashcards" },
  { id: "quizzes", label: "Quizzes" },
] as const;

type Tab = (typeof tabs)[number]["id"];

export function StudyWorkspace({ documents }: { documents: StudyDocument[] }) {
  const [tab, setTab] = useState<Tab>("materials");
  const [selectedDocumentIds, setSelectedDocumentIds] = useState<string[]>([]);

  function toggleDocument(id: string) {
    setSelectedDocumentIds((current) =>
      current.includes(id)
        ? current.filter((selected) => selected !== id)
        : [...current, id],
    );
  }

  return (
    <div className="mx-auto max-w-7xl">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-primary">Learn</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Study materials</h1>
          <p className="mt-2 max-w-2xl text-sm text-secondary-text">
            Turn your processed documents into revision notes, flashcards, and quizzes.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link href="/documents" className="text-sm text-secondary-text hover:text-foreground">
            Documents
          </Link>
          <Link href="/dashboard" className="text-sm text-secondary-text hover:text-foreground">
            Dashboard
          </Link>
        </div>
      </header>

      <div className="mt-8 grid gap-6 lg:grid-cols-[270px_minmax(0,1fr)]">
        <aside className="h-fit rounded-2xl border border-border bg-card p-5">
          <h2 className="font-semibold">Source documents</h2>
          <p className="mt-1 text-xs text-secondary-text">
            Choose one or more processed documents to ground generated material.
          </p>
          {documents.length ? (
            <div className="mt-4 max-h-80 space-y-2 overflow-auto">
              {documents.map((document) => (
                <label
                  key={document.id}
                  className="flex cursor-pointer items-start gap-3 rounded-lg px-2 py-2 text-sm hover:bg-secondary"
                >
                  <input
                    type="checkbox"
                    checked={selectedDocumentIds.includes(document.id)}
                    onChange={() => toggleDocument(document.id)}
                    className="mt-0.5 accent-primary"
                  />
                  <span>{document.title}</span>
                </label>
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-lg bg-sidebar p-3 text-sm text-secondary-text">
              No processed documents yet. Upload or add text in your library first.
            </p>
          )}
          <p className="mt-3 text-xs text-muted">
            {selectedDocumentIds.length} selected
          </p>
        </aside>

        <section className="min-w-0">
          <div className="flex flex-wrap gap-2 border-b border-border pb-3">
            {tabs.map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`rounded-lg px-4 py-2 text-sm font-medium ${
                  tab === item.id
                    ? "bg-primary text-on-primary"
                    : "border border-border bg-card hover:bg-secondary"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="pt-5">
            {tab === "materials" && (
              <MaterialsPanel selectedDocumentIds={selectedDocumentIds} />
            )}
            {tab === "flashcards" && (
              <FlashcardsPanel
                documents={documents}
                selectedDocumentIds={selectedDocumentIds}
              />
            )}
            {tab === "quizzes" && (
              <QuizzesPanel
                selectedDocumentIds={selectedDocumentIds}
              />
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
