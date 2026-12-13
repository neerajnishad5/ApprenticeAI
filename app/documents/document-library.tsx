"use client";
import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ThemeToggle } from "../theme-provider";
import { ConfirmDialog, FeedbackSnackbar } from "../components/feedback";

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
  const searchParams = useSearchParams();
  const [documents, setDocuments] = useState(initialDocuments);
  const [folders, setFolders] = useState(initialFolders);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [statusUpdateError, setStatusUpdateError] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<Document | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notification, setNotification] = useState<{
    message: string;
    severity: "success" | "error";
  } | null>(null);
  const [tab, setTab] = useState<"upload" | "text">("upload");

  const refresh = useCallback(async () => {
    const response = await fetch("/api/documents", { cache: "no-store" });
    if (!response.ok) {
      throw new Error("Unable to refresh documents.");
    }
    const data = (await response.json()) as { documents: Document[] };
    setDocuments(data.documents);
    setStatusUpdateError("");
  }, []);

  useEffect(() => {
    if (!documents.some((document) => ["UPLOADED", "PROCESSING"].includes(document.status))) {
      return;
    }

    let active = true;
    let timeout: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        await refresh();
      } catch {
        if (active) {
          setStatusUpdateError("Could not refresh document statuses. Retrying...");
        }
      } finally {
        if (active) timeout = setTimeout(() => void poll(), 2500);
      }
    };

    timeout = setTimeout(() => void poll(), 1500);
    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [documents, refresh]);

  async function createFolder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const response = await fetch("/api/folders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: form.get("folderName") }),
    });
    if (response.ok) {
      formElement.reset();
      const data = await response.json();
      setFolders((current) => [
        ...current,
        { ...data.folder, _count: { documents: 0 } },
      ]);
      setNotification({ message: "Folder created.", severity: "success" });
    } else {
      const data = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;
      setNotification({
        message: data?.error ?? "Unable to create folder.",
        severity: "error",
      });
    }
  }

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setPending(true);
    setError("");
    setSuccess("");
    const form = new FormData(formElement);

    try {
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
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        setError(data?.error ?? "Upload failed.");
        return;
      }

      const data = (await response.json()) as {
        documents?: { id: string }[];
        document?: { id: string };
      };
      const addedCount = data.documents?.length ?? (data.document ? 1 : 0);
      if (addedCount === 0) {
        throw new Error("The server accepted the upload but returned no document.");
      }
      formElement.reset();
      setSelectedFiles([]);
      setSuccess(
        `${addedCount} ${addedCount === 1 ? "document" : "documents"} added. Text extraction and search indexing are starting in the background.`,
      );
      try {
        await refresh();
      } catch (cause) {
        setError(
          cause instanceof Error
            ? `Upload succeeded, but the library could not refresh: ${cause.message}`
            : "Upload succeeded, but the library could not refresh. Reload this page to see the document.",
        );
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Upload failed.");
    } finally {
      setPending(false);
    }
  }

  async function retry(id: string) {
    setError("");
    try {
      const response = await fetch(`/api/documents/${id}/retry`, { method: "POST" });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(data?.error ?? "Unable to retry document processing.");
      }
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to retry document processing.");
    }
  }

  async function removeDocument() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/documents/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(data?.error ?? "Unable to delete document.");
      }
      setDocuments((current) =>
        current.filter((document) => document.id !== deleteTarget.id),
      );
      setNotification({ message: "Document deleted.", severity: "success" });
      setDeleteTarget(null);
    } catch (cause) {
      setNotification({
        message: cause instanceof Error ? cause.message : "Unable to delete document.",
        severity: "error",
      });
    } finally {
      setDeleting(false);
    }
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
          <Link
            href="/study"
            className="text-sm hidden text-secondary-text hover:text-foreground"
          >
            Study materials
          </Link>
          <Link
            href="/dashboard"
            className="text-sm text-secondary-text hover:text-foreground"
          >
            Dashboard
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <section className="mt-8 grid gap-6 lg:grid-cols-[320px_1fr]">
        <div className="space-y-6">
          <div className="border border-border bg-card p-5">
            <h2 className="font-semibold">Folders</h2>
            <form onSubmit={createFolder} className="mt-4 flex gap-2">
              <input
                name="folderName"
                required
                placeholder="New folder"
                className="min-w-0 flex-1 border border-border bg-sidebar px-3 py-2"
              />
              <button className="bg-primary px-3 py-2 font-semibold text-on-primary hover:cursor-pointer">
                Add
              </button>
            </form>
            <div className="mt-4 space-y-1">
              {folders.map((folder) => (
                <button
                  key={folder.id}
                  onClick={() => router.push(`/documents?folder=${folder.id}`)}
                  className="flex w-full justify-between px-3 py-2 text-left text-sm hover:bg-secondary"
                >
                  <span>{folder.name}</span>
                  <span className="text-muted">{folder._count.documents}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className=" border border-border bg-card p-5">
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setTab("upload");
                  setError("");
                  setSuccess("");
                }}
                className={` px-4 py-2 text-sm cursor-pointer ${tab === "upload" ? "bg-primary text-on-primary" : "border border-border"}`}
              >
                Upload files
              </button>
              <button
                onClick={() => {
                  setTab("text");
                  setError("");
                  setSuccess("");
                }}
                className={` px-4 py-2 text-sm cursor-pointer ${tab === "text" ? "bg-primary text-on-primary" : "border border-border"}`}
              >
                Add text
              </button>
            </div>
            {error && (
              <p className="mt-4 bg-error-surface px-4 py-3 text-sm text-error">
                {error}
              </p>
            )}
            {success && (
              <p role="status" className="mt-4 bg-success/10 px-4 py-3 text-sm text-success">
                {success}
              </p>
            )}
            <form onSubmit={upload} className="mt-5 grid gap-4 md:grid-cols-2">
              {tab === "upload" ? (
                <label className={`md:col-span-2 flex flex-col items-center justify-center border-2 border-dashed border-border bg-sidebar px-6 py-6 text-center transition hover:border-primary hover:bg-secondary/50 ${pending ? "cursor-wait opacity-70" : "cursor-pointer"}`}>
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
                    {selectedFiles.length
                      ? "Click to replace selected files"
                      : "Click to choose documents"}
                  </span>

                  <span className="mt-1 text-sm text-secondary-text">
                    PDF, DOCX, or TXT · up to 20 MB each · multiple files supported
                  </span>

                  {selectedFiles.length > 0 && (
                    <ul aria-live="polite" className="mt-4 w-full max-w-xl space-y-2 text-left">
                      {selectedFiles.map((file, index) => (
                        <li
                          key={`${file.name}-${file.lastModified}-${index}`}
                          className="flex flex-wrap justify-between gap-x-4 gap-y-1 border border-border bg-card px-3 py-2 text-sm"
                        >
                          <span className="break-all font-medium text-foreground">{file.name}</span>
                          <span className="shrink-0 text-secondary-text">
                            {(file.size / (1024 * 1024)).toFixed(2)} MB
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <input
                    name="files"
                    type="file"
                    multiple
                    accept=".pdf,.docx,.txt"
                    required
                    disabled={pending}
                    onChange={(event) => {
                      setSelectedFiles(Array.from(event.currentTarget.files ?? []));
                      setError("");
                      setSuccess("");
                    }}
                    className="sr-only"
                  />
                </label>
              ) : (
                <textarea
                  name="content"
                  required
                  minLength={1}
                  placeholder="Paste study text..."
                  className="min-h-40  border border-border bg-sidebar px-4 py-3 md:col-span-2"
                />
              )}
              <input
                name="title"
                placeholder={
                  tab === "text"
                    ? "Document title"
                    : "Optional title (single file only)"
                }
                className=" border border-border bg-sidebar px-4 py-3"
              />
              <input
                name="tags"
                placeholder="Tags (comma separated)"
                className=" border border-border bg-sidebar px-4 py-3"
              />
              <select
                name="folderId"
                defaultValue=""
                className=" border border-border bg-sidebar px-4 py-3"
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
                className=" border border-border bg-sidebar px-4 py-3"
              />
              <button
                disabled={pending || (tab === "upload" && selectedFiles.length === 0)}
                className=" bg-primary px-5 py-3 font-semibold text-on-primary md:col-span-2 disabled:opacity-60 hover:cursor-pointer"
              >
                {pending
                  ? tab === "upload"
                    ? "Uploading..."
                    : "Adding text..."
                  : tab === "upload"
                    ? selectedFiles.length
                      ? `Upload ${selectedFiles.length} ${selectedFiles.length === 1 ? "file" : "files"}`
                      : "Choose files to upload"
                    : "Add document"}
              </button>
            </form>
            <p className="mt-3 text-xs text-secondary-text">
              Files are stored privately and processed in the background. Wait until a document shows PROCESSED before asking the tutor or generating study materials.
            </p>
          </div>

          <div className="space-y-3">
            {statusUpdateError && (
              <p role="status" className="border border-border bg-card px-4 py-3 text-sm text-secondary-text">
                {statusUpdateError}
              </p>
            )}
            {documents.map((document) => (
              <article
                key={document.id}
                className="border border-border bg-card p-5"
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
                      <span
                        role="status"
                        aria-live={["UPLOADED", "PROCESSING"].includes(document.status) ? "polite" : undefined}
                        className={`inline-flex items-center gap-1.5 ${
                          document.status === "PROCESSED"
                            ? "text-success"
                            : document.status === "FAILED"
                              ? "text-error"
                              : "text-secondary-text"
                        }`}
                      >
                        {["UPLOADED", "PROCESSING"].includes(document.status) && (
                          <svg
                            aria-hidden="true"
                            className="h-3.5 w-3.5 animate-spin"
                            viewBox="0 0 24 24"
                            fill="none"
                          >
                            <circle
                              className="opacity-25"
                              cx="12"
                              cy="12"
                              r="9"
                              stroke="currentColor"
                              strokeWidth="3"
                            />
                            <path
                              className="opacity-75"
                              fill="currentColor"
                              d="M12 3a9 9 0 0 0-9 9h3a6 6 0 0 1 6-6V3Z"
                            />
                          </svg>
                        )}
                        {document.status === "UPLOADED"
                          ? "Queued"
                          : document.status === "PROCESSING"
                            ? "Processing"
                            : document.status === "PROCESSED"
                              ? "Processed"
                              : "Failed"}
                      </span>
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
                        className=" border border-border px-3 py-2 text-sm"
                      >
                        Retry
                      </button>
                    )}
                    <button
                      onClick={() => setDeleteTarget(document)}
                      className=" border border-error/30 px-3 py-2 text-sm text-error hover:cursor-pointer"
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
                        className=" bg-secondary px-2 py-1 text-xs text-secondary-text"
                      >
                        #{tag.name}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            ))}
            {documents.length === 0 && (
              <p className=" border border-dashed border-border p-8 text-center text-secondary-text">
                No documents yet.
              </p>
            )}
          </div>
        </div>
      </section>
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete document?"
        description={
          <>
            This permanently deletes <strong>{deleteTarget?.title}</strong>, & its
            original file.
          </>
        }
        pending={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void removeDocument()}
      />
      <FeedbackSnackbar
        open={searchParams.get("deleted") === "1" || Boolean(notification)}
        message={
          searchParams.get("deleted") === "1"
            ? "Document deleted."
            : notification?.message ?? ""
        }
        severity={searchParams.get("deleted") === "1" ? "success" : notification?.severity ?? "success"}
        onClose={() => {
          setNotification(null);
          if (searchParams.get("deleted") === "1") {
            router.replace("/documents", { scroll: false });
          }
        }}
      />
    </div>
  );
}
