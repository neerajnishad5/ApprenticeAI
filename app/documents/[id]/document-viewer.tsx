"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ThemeToggle } from "../../theme-provider";
import { ConfirmDialog, FeedbackSnackbar } from "../../components/feedback";

type Props = {
  document: {
    id: string;
    title: string;
    description: string | null;
    originalName: string | null;
    mimeType: string;
    sizeBytes: number;
    status: "UPLOADED" | "PROCESSING" | "PROCESSED" | "FAILED";
    failureReason: string | null;
    extractedText: string | null;
    createdAt: Date;
    processedAt: Date | null;
    folder: { id: string; name: string } | null;
    tags: { name: string }[];
  };
};

export function DocumentViewer({ document }: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [notification, setNotification] = useState<{
    message: string;
    severity: "success" | "error";
  } | null>(null);
  const [title, setTitle] = useState(document.title);
  const [description, setDescription] = useState(document.description ?? "");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const response = await fetch(`/api/documents/${document.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: form.get("title"),
        description: form.get("description") || null,
        tags: String(form.get("tags") ?? "")
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
      }),
    });
    setPending(false);
    if (!response.ok) {
      setError((await response.json()).error ?? "Unable to update document.");
      return;
    }
    setEditing(false);
    router.refresh();
  }

  async function retry() {
    await fetch(`/api/documents/${document.id}/retry`, { method: "POST" });
    router.refresh();
  }

  async function remove() {
    setPending(true);
    try {
      const response = await fetch(`/api/documents/${document.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(data?.error ?? "Unable to delete document.");
      }
      router.replace("/documents?deleted=1");
    } catch (cause) {
      setNotification({
        message: cause instanceof Error ? cause.message : "Unable to delete document.",
        severity: "error",
      });
      setPending(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex items-center justify-between">
        <Link href="/documents" className="text-sm text-primary">&larr; Back to documents</Link>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link href="/tutor" className="rounded-lg border border-border px-3 py-2 text-sm hover:bg-secondary">Ask AI Tutor</Link>
        </div>
      </div>
      <section className="mt-5 rounded-2xl border border-border bg-card p-6">
        {editing ? (
          <form onSubmit={save} className="grid gap-4">
            {error && <p className="rounded-lg bg-error-surface px-4 py-3 text-sm text-error">{error}</p>}
            <input name="title" value={title} onChange={(event) => setTitle(event.target.value)} required className="rounded-lg border border-border bg-sidebar px-4 py-3 text-2xl font-bold" />
            <textarea name="description" value={description} onChange={(event) => setDescription(event.target.value)} className="min-h-24 rounded-lg border border-border bg-sidebar px-4 py-3" />
            <input name="tags" defaultValue={document.tags.map((tag) => tag.name).join(", ")} className="rounded-lg border border-border bg-sidebar px-4 py-3" />
            <div className="flex gap-2">
              <button disabled={pending} className="rounded-lg bg-primary px-4 py-2 font-semibold text-on-primary hover:cursor-pointer">{pending ? "Saving..." : "Save"}</button>
              <button type="button" onClick={() => setEditing(false)} className="rounded-lg border border-border px-4 py-2 hover:cursor-pointer">Cancel</button>
            </div>
          </form>
        ) : (
          <>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="text-3xl font-bold">{document.title}</h1>
                {document.description && <p className="mt-3 text-secondary-text">{document.description}</p>}
              </div>
              <div className="flex gap-2">
                <button onClick={() => setEditing(true)} className="rounded-lg border border-border px-3 py-2 text-sm hover:cursor-pointer">Rename / edit</button>
                <button onClick={() => setDeleteOpen(true)} className="rounded-lg border border-error/30 px-3 py-2 text-sm text-error hover:cursor-pointer">Delete</button>
              </div>
            </div>
          </>
        )}

        <dl className="mt-6 grid gap-4 border-t border-border pt-6 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div><dt className="text-muted">Status</dt><dd className="mt-1">{document.status}</dd></div>
          <div><dt className="text-muted">File</dt><dd className="mt-1">{document.originalName ?? "Direct text"}</dd></div>
          <div><dt className="text-muted">Size</dt><dd className="mt-1">{(document.sizeBytes / 1024).toFixed(1)} KB</dd></div>
          <div><dt className="text-muted">Folder</dt><dd className="mt-1">{document.folder?.name ?? "None"}</dd></div>
        </dl>
        {document.tags.length > 0 && <div className="mt-4 flex flex-wrap gap-2">{document.tags.map((tag) => <span key={tag.name} className="rounded-full bg-secondary px-2 py-1 text-xs">#{tag.name}</span>)}</div>}
        {document.status === "FAILED" && (
          <div className="mt-6 rounded-lg bg-error-surface p-4">
            <p className="text-sm text-error">{document.failureReason ?? "Processing failed."}</p>
            <button onClick={retry} className="mt-3 rounded-lg border border-border px-3 py-2 text-sm">Retry processing</button>
          </div>
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-border bg-card p-6">
        <h2 className="text-xl font-semibold">Extracted text</h2>
        {document.extractedText ? (
          <pre className="mt-4 max-h-[600px] overflow-auto whitespace-pre-wrap font-sans text-sm leading-7 text-secondary-text">{document.extractedText}</pre>
        ) : (
          <p className="mt-4 text-sm text-secondary-text">No extracted text is available while processing is pending or after a failure.</p>
        )}
      </section>

      {/* <section className="mt-6 rounded-2xl border border-dashed border-border p-6">
        <h2 className="text-xl font-semibold">AI study resources</h2>
        <p className="mt-2 text-sm text-secondary-text">Study resources are available after the AI study features phase.</p>
      </section> */}

      <ConfirmDialog
        open={deleteOpen}
        title="Delete document?"
        description={
          <>
            This permanently deletes <strong>{document.title}</strong>, its
            original file.
          </>
        }
        pending={pending}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => void remove()}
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
