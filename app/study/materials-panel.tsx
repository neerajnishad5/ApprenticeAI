"use client";

import { FormEvent, useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { readApiError, SourceReferences, waitForStudyJob } from "./study-shared";
import { AI_STUDY_GENERATION_ENABLED } from "@/lib/study-materials/feature-flags";
import { ConfirmDialog, FeedbackSnackbar } from "../components/feedback";

type Material = {
  id: string;
  kind: string;
  title: string;
  body: string;
  sourceRefs: unknown;
  createdAt: string | Date;
};

const kinds = [
  ["SHORT_SUMMARY", "Short summary"],
  ["DETAILED_SUMMARY", "Detailed summary"],
  ["CHAPTER_SUMMARY", "Chapter-wise summary"],
  ["TOPIC_SUMMARY", "Topic-wise summary"],
  ["KEY_TAKEAWAYS", "Key takeaways"],
  ["DEFINITIONS", "Important definitions"],
  ["FORMULAS", "Important formulas"],
  ["REVISION_NOTES", "Revision notes"],
  ["GLOSSARY", "Glossary"],
];

export function MaterialsPanel({
  selectedDocumentIds,
}: {
  selectedDocumentIds: string[];
}) {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [kind, setKind] = useState("SHORT_SUMMARY");
  const [pending, setPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<Record<string, { title: string; body: string }>>({});
  const [deleteTarget, setDeleteTarget] = useState<Material | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notification, setNotification] = useState<{
    message: string;
    severity: "success" | "error";
  } | null>(null);

  async function refresh() {
    const response = await fetch("/api/study/materials");
    if (!response.ok) throw new Error(await readApiError(response, "Unable to load study materials."));
    const data = (await response.json()) as { materials: Material[] };
    setMaterials(data.materials);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/study/materials")
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(await readApiError(response, "Unable to load study materials."));
        }
        return (await response.json()) as { materials: Material[] };
      })
      .then((data) => {
        if (active) setMaterials(data.materials);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Unable to load study materials.");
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
      setError("Select at least one processed document.");
      return;
    }
    setError("");
    setPending(true);
    try {
      const response = await fetch("/api/study/materials/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, documentIds: selectedDocumentIds }),
      });
      if (!response.ok) throw new Error(await readApiError(response, "Generation failed."));
      const { jobId } = (await response.json()) as { jobId: string };
      await waitForStudyJob(jobId);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Generation failed.");
    } finally {
      setPending(false);
    }
  }

  function startEditing(material: Material) {
    setEditingId(material.id);
    setEditValues((current) => ({
      ...current,
      [material.id]: { title: material.title, body: material.body },
    }));
  }

  async function save(material: Material) {
    const value = editValues[material.id];
    if (!value) return;
    setError("");
    const response = await fetch(`/api/study/materials/${material.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(value),
    });
    if (!response.ok) {
      setError(await readApiError(response, "Unable to save material."));
      return;
    }
    setEditingId(null);
    await refresh();
  }

  async function remove(material: Material) {
    setDeleting(true);
    try {
      const response = await fetch(`/api/study/materials/${material.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        throw new Error(await readApiError(response, "Unable to delete material."));
      }
      setMaterials((current) => current.filter((item) => item.id !== material.id));
      setDeleteTarget(null);
      setNotification({ message: "Study material deleted.", severity: "success" });
    } catch (cause) {
      setNotification({
        message: cause instanceof Error ? cause.message : "Unable to delete material.",
        severity: "error",
      });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5">
      {AI_STUDY_GENERATION_ENABLED ? (
      <section className="  border border-border bg-card p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Generate from documents</h2>
        <p className="mt-1 text-sm text-secondary-text">
          Summaries and glossary entries are saved with source references and can be edited.
        </p>
        <form onSubmit={generate} className="mt-4 flex flex-wrap items-end gap-3">
          <label className="grid gap-1 text-sm">
            Material type
            <select
              value={kind}
              onChange={(event) => setKind(event.target.value)}
              className="min-w-60   border border-border bg-sidebar px-3 py-2"
            >
              {kinds.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <button
            disabled={pending || !selectedDocumentIds.length}
            className="  bg-primary px-4 py-2 font-semibold text-on-primary disabled:opacity-50"
          >
            {pending ? "Generating..." : "Generate material"}
          </button>
          <span className="text-xs text-muted">
            {selectedDocumentIds.length} source document(s) selected
          </span>
        </form>
        {error && <p className="mt-4   bg-error-surface px-4 py-3 text-sm text-error">{error}</p>}
      </section>
      ) : (
        <p role="status" className="border border-border bg-card p-4 text-sm text-secondary-text">
          AI summary and glossary generation is temporarily paused while we improve generation speed. Your saved materials are still available below.
        </p>
      )}

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">Your study materials</h2>
          <span className="text-sm text-secondary-text">{materials.length} saved</span>
        </div>
        {loading ? (
          <p className="text-sm text-secondary-text">Loading materials...</p>
        ) : !materials.length ? (
          <div className=" border border-dashed border-border bg-card px-6 py-10 text-center text-sm text-secondary-text">
            Generated summaries and glossary entries will appear here.
          </div>
        ) : (
          materials.map((material) => {
            const editing = editingId === material.id;
            const value = editValues[material.id] ?? {
              title: material.title,
              body: material.body,
            };
            return (
              <article key={material.id} className="  border border-border bg-card p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    {editing ? (
                      <input
                        value={value.title}
                        onChange={(event) =>
                          setEditValues((current) => ({
                            ...current,
                            [material.id]: { ...value, title: event.target.value },
                          }))
                        }
                        className="w-full  border border-border bg-sidebar px-3 py-2 text-lg font-semibold"
                        aria-label="Material title"
                      />
                    ) : (
                      <h3 className="text-lg font-semibold">{material.title}</h3>
                    )}
                    <p className="mt-1 text-xs uppercase tracking-wide text-primary">
                      {kinds.find(([kindValue]) => kindValue === material.kind)?.[1] ?? material.kind}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {editing ? (
                      <>
                        <button onClick={() => void save(material)} className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-on-primary">Save</button>
                        <button onClick={() => setEditingId(null)} className="rounded-lg border border-border px-3 py-2 text-sm">Cancel</button>
                      </>
                    ) : (
                      <button onClick={() => startEditing(material)} className="rounded-lg border border-border px-3 py-2 text-sm hover:bg-secondary">Edit</button>
                    )}
                    <button onClick={() => setDeleteTarget(material)} className="rounded-lg border border-border px-3 py-2 text-sm text-error hover:bg-error-surface">Delete</button>
                  </div>
                </div>
                {editing ? (
                  <textarea
                    value={value.body}
                    onChange={(event) =>
                      setEditValues((current) => ({
                        ...current,
                        [material.id]: { ...value, body: event.target.value },
                      }))
                    }
                    rows={12}
                    className="mt-4 w-full  border border-border bg-sidebar p-3 text-sm leading-6"
                    aria-label="Material content"
                  />
                ) : (
                  <div className="prose prose-sm mt-4 max-w-none text-foreground prose-headings:text-foreground prose-p:text-foreground prose-li:text-foreground">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{material.body}</ReactMarkdown>
                  </div>
                )}
                <SourceReferences sources={material.sourceRefs} />
              </article>
            );
          })
        )}
      </section>
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete study material?"
        description={<>Permanently delete <strong>{deleteTarget?.title}</strong>?</>}
        pending={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) void remove(deleteTarget);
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
