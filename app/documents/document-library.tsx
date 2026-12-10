"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ThemeToggle } from "../theme-provider";

type Folder = {
  id: string;
  name: string;
  _count: { documents: number };
};

type Document = {
  id: string;
  title: string;
  status: "UPLOADED" | "PROCESSING" | "PROCESSED" | "FAILED";
  sizeBytes: number;
  folderId: string | null;
  folder: { id: string; name: string } | null;
  tags: { name: string }[];
  failureReason: string | null;
  updatedAt: Date;
};

export function DocumentLibrary({
  initialDocuments,
  initialFolders,
}: {
  initialDocuments: Document[];
  initialFolders: Folder[];
}) {
  const router = useRouter();
  const [documents, setDocuments] = useState(initialDocuments);
  const [folders, setFolders] = useState(initialFolders);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"upload" | "text">("upload");

  async function refresh() {
    const response = await fetch("/api/documents");
    const data = await response.json();
    if (response.ok) setDocuments(data.documents);
  }

  async function createFolder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/folders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: form.get("folderName") }),
    });
    if (response.ok) {
      event.currentTarget.reset();
      const data = await response.json();
      setFolders((current) => [
        ...current,
        { ...data.folder, _count: { documents: 0 } },
      ]);
    } else {
      setError((await response.json()).error);
    }
  }

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);

    const response = await fetch(
      tab === "upload" ? "/api/documents/upload" : "/api/documents/text",
      tab === "upload"
        ? { method: "POST", body: form }
        : {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title: form.get("title"),
              description: form.get("description"),
              content: form.get("content"),
              folderId: form.get("folderId") || null,
              tags: String(form.get("tags") ?? "")
                .split(",")
                .map((tag) => tag.trim())
                .filter(Boolean),
            }),
          },
    );
    setPending(false);
    if (!response.ok) {
      setError((await response.json()).error ?? "Upload failed.");
      return;
    }
    event.currentTarget.reset();
    await refresh();
  }

  async function retry(id: string) {
    await fetch(`/api/documents/${id}/retry`, { method: "POST" });
    await refresh();
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this document and all extracted chunks?"))
      return;
    await fetch(`/api/documents/${id}`, { method: "DELETE" });
    setDocuments((current) => current.filter((document) => document.id !== id));
  }

  return (
    <div className="mx-auto max-w-6xl">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-primary">
            Library
          </p>
          <h1 className="mt-2 text-4xl font-bold">Documents</h1>
        </div>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link
            href="/study"
            className="text-sm text-secondary-text hover:text-foreground"
          >
            Study materials
          </Link>
          <Link
            href="/dashboard"
            className="text-sm text-secondary-text hover:text-foreground"
          >
            Dashboard
          </Link>
        </div>
      </header>

      <section className="mt-8 grid gap-6 lg:grid-cols-[320px_1fr]">
        <div className="space-y-6">
          <div className="rounded-2xl border border-border bg-card p-5">
            <h2 className="font-semibold">Folders</h2>
            <form onSubmit={createFolder} className="mt-4 flex gap-2">
              <input
                name="folderName"
                required
                placeholder="New folder"
                className="min-w-0 flex-1 rounded-lg border border-border bg-sidebar px-3 py-2"
              />
              <button className="rounded-lg bg-primary px-3 py-2 font-semibold text-on-primary">
                Add
              </button>
            </form>
            <div className="mt-4 space-y-1">
              {folders.map((folder) => (
                <button
                  key={folder.id}
                  onClick={() => router.push(`/documents?folder=${folder.id}`)}
                  className="flex w-full justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-secondary"
                >
                  <span>{folder.name}</span>
                  <span className="text-muted">{folder._count.documents}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="flex gap-2">
              <button
                onClick={() => setTab("upload")}
                className={`rounded-lg px-4 py-2 text-sm ${tab === "upload" ? "bg-primary text-on-primary" : "border border-border"}`}
              >
                Upload files
              </button>
              <button
                onClick={() => setTab("text")}
                className={`rounded-lg px-4 py-2 text-sm ${tab === "text" ? "bg-primary text-on-primary" : "border border-border"}`}
              >
                Add text
              </button>
            </div>
            {error && (
              <p className="mt-4 rounded-lg bg-error-surface px-4 py-3 text-sm text-error">
                {error}
              </p>
            )}
            <form onSubmit={upload} className="mt-5 grid gap-4 md:grid-cols-2">
              {tab === "upload" ? (
                <label className="md:col-span-2 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-border bg-sidebar px-6 py-10 text-center transition hover:border-primary hover:bg-secondary/50">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="26"
                      height="26"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="17 8 12 3 7 8" />
                      <line x1="12" y1="3" x2="12" y2="15" />
                    </svg>
                  </div>

                  <span className="font-semibold text-foreground">
                    Click to upload documents
                  </span>

                  <span className="mt-1 text-sm text-secondary-text">
                    Select PDF, DOCX, or TXT files (multiple files supported)
                  </span>

                  <input
                    name="files"
                    type="file"
                    multiple
                    accept=".pdf,.docx,.txt"
                    required
                    className="sr-only"
                  />
                </label>
              ) : (
                <textarea
                  name="content"
                  required
                  minLength={1}
                  placeholder="Paste study text..."
                  className="min-h-40 rounded-lg border border-border bg-sidebar px-4 py-3 md:col-span-2"
                />
              )}
              <input
                name="title"
                placeholder={
                  tab === "text" ? "Document title" : "Optional shared title"
                }
                className="rounded-lg border border-border bg-sidebar px-4 py-3"
              />
              <input
                name="tags"
                placeholder="Tags (comma separated)"
                className="rounded-lg border border-border bg-sidebar px-4 py-3"
              />
              <select
                name="folderId"
                defaultValue=""
                className="rounded-lg border border-border bg-sidebar px-4 py-3"
              >
                <option value="">No folder</option>
                {folders.map((folder) => (
                  <option key={folder.id} value={folder.id}>
                    {folder.name}
                  </option>
                ))}
              </select>
              <input
                name="description"
                placeholder="Description"
                className="rounded-lg border border-border bg-sidebar px-4 py-3"
              />
              <button
                disabled={pending}
                className="rounded-lg bg-primary px-5 py-3 font-semibold text-on-primary md:col-span-2 disabled:opacity-60"
              >
                {pending ? "Adding..." : "Add document"}
              </button>
            </form>
          </div>

          <div className="space-y-3">
            {documents.map((document) => (
              <article
                key={document.id}
                className="rounded-2xl border border-border bg-card p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Link
                      href={`/documents/${document.id}`}
                      className="text-lg font-semibold hover:text-primary"
                    >
                      {document.title}
                    </Link>
                    <p className="mt-1 text-xs text-secondary-text">
                      {(document.sizeBytes / 1024).toFixed(1)} KB ·{" "}
                      {document.status}
                    </p>
                    {document.folder && (
                      <p className="mt-1 text-xs text-primary">
                        {document.folder.name}
                      </p>
                    )}
                    {document.failureReason && (
                      <p className="mt-2 max-w-xl text-sm text-error">
                        {document.failureReason}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {document.status === "FAILED" && (
                      <button
                        onClick={() => retry(document.id)}
                        className="rounded-lg border border-border px-3 py-2 text-sm"
                      >
                        Retry
                      </button>
                    )}
                    <button
                      onClick={() => remove(document.id)}
                      className="rounded-lg border border-error/30 px-3 py-2 text-sm text-error"
                    >
                      Delete
                    </button>
                  </div>
                </div>
                {document.tags.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {document.tags.map((tag) => (
                      <span
                        key={tag.name}
                        className="rounded-full bg-secondary px-2 py-1 text-xs text-secondary-text"
                      >
                        #{tag.name}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            ))}
            {documents.length === 0 && (
              <p className="rounded-2xl border border-dashed border-border p-8 text-center text-secondary-text">
                No documents yet.
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
