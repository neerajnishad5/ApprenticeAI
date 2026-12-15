"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import ReactMarkdown from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import remarkGfm from "remark-gfm";
import type { ExplanationMode } from "@/lib/ai/prompt-manager";
import { ThemeToggle } from "../theme-provider";
import { ConfirmDialog, FeedbackSnackbar } from "../components/feedback";

type ConversationSummary = {
  id: string;
  title: string;
  updatedAt: string | Date;
};

type Source = {
  citationIndex: number;
  documentId: string;
  title: string;
  chunkIndex: number;
  excerpt: string;
  similarity: number;
};

type ChatMessage = {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
  provider?: string | null;
  citations?: Source[] | null;
};

type StudyDocument = { id: string; title: string };

const modes: Array<{ value: ExplanationMode; label: string }> = [
  { value: "simple", label: "Explain simply" },
  { value: "beginner", label: "Beginner" },
  { value: "real_world_example", label: "Real-world example" },
  { value: "step_by_step", label: "Step by step" },
  { value: "compare", label: "Compare concepts" },
  { value: "interview", label: "Interview style" },
  { value: "analogy", label: "Analogy" },
  { value: "five_points", label: "Summarize in five points" },
];

export function TutorChat({
  initialConversations,
  documents,
  userName,
}: {
  initialConversations: ConversationSummary[];
  documents: StudyDocument[];
  userName: string;
}) {
  const searchParams = useSearchParams();
  const [conversations, setConversations] = useState(initialConversations);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [selectedDocumentIds, setSelectedDocumentIds] = useState(
    documents.map((document) => document.id),
  );
  const [mode, setMode] = useState<ExplanationMode>("simple");
  const [quickFollowup, setQuickFollowup] = useState(false);
  const [question, setQuestion] = useState(searchParams.get("question") ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [copyMessage, setCopyMessage] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ConversationSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notification, setNotification] = useState<{
    message: string;
    severity: "success" | "error";
  } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function loadConversation(id: string) {
    setActiveId(id);
    setError("");
    const response = await fetch(`/api/tutor/conversations/${id}`);
    const data = await response.json();
    if (!response.ok) {
      setError(data.error ?? "Unable to load conversation.");
      return;
    }
    setMessages(data.conversation.messages);
  }

  async function newConversation() {
    abortRef.current?.abort();
    setPending(false);
    const response = await fetch("/api/tutor/conversations", { method: "POST" });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error ?? "Unable to start a conversation.");
      return;
    }
    setConversations((current) => [data.conversation, ...current]);
    setActiveId(data.conversation.id);
    setMessages([]);
  }

  async function refreshConversations() {
    const response = await fetch("/api/tutor/conversations");
    if (response.ok) {
      const data = await response.json();
      setConversations(data.conversations);
    }
  }

  async function renameConversation(id: string) {
    const current = conversations.find((conversation) => conversation.id === id);
    const title = window.prompt("Conversation title", current?.title ?? "");
    if (!title?.trim()) return;
    const response = await fetch(`/api/tutor/conversations/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    if (!response.ok) {
      setError((await response.json()).error ?? "Unable to rename conversation.");
      return;
    }
    await refreshConversations();
  }

  async function deleteConversation(id: string) {
    setDeleting(true);
    try {
      const response = await fetch(`/api/tutor/conversations/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(data?.error ?? "Unable to delete conversation.");
      }
      setConversations((current) => current.filter((item) => item.id !== id));
      if (activeId === id) {
        setActiveId(null);
        setMessages([]);
      }
      setDeleteTarget(null);
      setNotification({ message: "Conversation deleted.", severity: "success" });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Unable to delete conversation.";
      setError(message);
      setNotification({ message, severity: "error" });
    } finally {
      setDeleting(false);
    }
  }

  async function sendMessage(
    event?: FormEvent<HTMLFormElement>,
    regenerate = false,
  ) {
    event?.preventDefault();
    const text = regenerate
      ? [...messages].reverse().find((message) => message.role === "USER")?.content
      : question.trim();
    if (!text || pending) return;

    setError("");
    setQuestion("");
    setPending(true);
    const controller = new AbortController();
    abortRef.current = controller;
    let responseText = "";
    let streamConversationId = activeId;
    const tempUserId = `user-${Date.now()}`;
    const tempAssistantId = `assistant-${Date.now()}`;

    if (!regenerate) {
      setMessages((current) => [
        ...current,
        { id: tempUserId, role: "USER", content: text },
      ]);
    }
    setMessages((current) => [
      ...current,
      {
        id: tempAssistantId,
        role: "ASSISTANT",
        content: "",
        citations: [],
      },
    ]);

    try {
      const response = await fetch("/api/tutor/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          ...(activeId ? { conversationId: activeId } : {}),
          message: text,
          documentIds: selectedDocumentIds,
          searchAll: selectedDocumentIds.length === documents.length,
          mode,
          task: quickFollowup ? "quick_followup" : "complex_explanation",
          regenerate,
        }),
      });

      if (!response.ok || !response.body) {
        const data = await response.json();
        throw new Error(data.error ?? "Tutor request failed.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });
        const events = buffer.split(/\r?\n\r?\n/);
        buffer = events.pop() ?? "";

        for (const rawEvent of events) {
          const line = rawEvent
            .split(/\r?\n/)
            .find((item) => item.startsWith("data:"));
          if (!line) continue;
          const event = JSON.parse(line.slice(5).trim()) as {
            type: string;
            conversationId?: string;
            text?: string;
            provider?: string;
            sources?: Source[];
            error?: string;
          };

          if (event.type === "conversation" && event.conversationId) {
            streamConversationId = event.conversationId;
            setActiveId(event.conversationId);
          } else if (event.type === "sources") {
            setMessages((current) =>
              current.map((message) =>
                message.id === tempAssistantId
                  ? { ...message, citations: event.sources ?? [] }
                  : message,
              ),
            );
          } else if (event.type === "delta" && event.text) {
            responseText += event.text;
            setMessages((current) =>
              current.map((message) =>
                message.id === tempAssistantId
                  ? { ...message, content: responseText }
                  : message,
              ),
            );
          } else if (event.type === "error") {
            throw new Error(event.error ?? "Tutor response failed.");
          }
        }
        if (done) break;
      }

      if (streamConversationId) {
        await loadConversation(streamConversationId);
        await refreshConversations();
      }
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") {
        setMessages((current) =>
          current.filter((message) => message.id !== tempAssistantId),
        );
      } else {
        if (!responseText) {
          setMessages((current) =>
            current.filter((message) => message.id !== tempAssistantId),
          );
        }
        setError(caught instanceof Error ? caught.message : "Tutor request failed.");
      }
    } finally {
      setPending(false);
      abortRef.current = null;
    }
  }

  async function copyResponse(content: string) {
    await navigator.clipboard.writeText(content);
    setCopyMessage("Copied");
    window.setTimeout(() => setCopyMessage(""), 1500);
  }

  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-80 shrink-0 flex-col border-r border-border bg-sidebar/70 p-4 lg:flex">
        <div className="flex items-center justify-between">
          <Link href="/dashboard" className="text-sm text-secondary-text hover:text-foreground">← Dashboard</Link>
          <span className="text-xs text-muted">{userName}</span>
        </div>
        <button onClick={newConversation} className="mt-5 rounded-xl bg-primary px-4 py-3 text-left font-semibold text-on-primary">
          + New conversation
        </button>
        <h2 className="mb-2 mt-7 text-xs font-semibold uppercase tracking-widest text-muted">History</h2>
        <div className="space-y-2 overflow-y-auto">
          {conversations.map((conversation) => (
            <div key={conversation.id} className={`group flex items-center gap-1 rounded-xl ${activeId === conversation.id ? "bg-secondary" : "hover:bg-secondary"}`}>
              <button onClick={() => loadConversation(conversation.id)} className="min-w-0 flex-1 truncate px-3 py-3 text-left text-sm">
                {conversation.title}
              </button>
              <button title="Rename" onClick={() => renameConversation(conversation.id)} className="px-2 text-xs text-secondary-text hover:text-foreground">✎</button>
              <button title="Delete" onClick={() => setDeleteTarget(conversation)} className="px-2 text-xs text-secondary-text hover:text-error">×</button>
            </div>
          ))}
          {conversations.length === 0 && <p className="px-3 text-sm text-muted">Your conversations will appear here.</p>}
        </div>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-primary">ApprenticeAI </p>
            <h1 className="text-xl font-semibold">Document-grounded tutor</h1>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <div className="flex gap-2 lg:hidden">
              <button onClick={newConversation} className="rounded-lg border border-border px-3 py-2 text-sm">New</button>
              <Link href="/dashboard" className="rounded-lg border border-border px-3 py-2 text-sm">Home</Link>
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
          {messages.length === 0 ? (
            <div className="mx-auto mt-20 max-w-2xl text-center">
              <h2 className="text-3xl font-bold">What would you like to learn?</h2>
              <p className="mt-3 text-secondary-text">Ask about your materials or use the tutor for general explanations.</p>
            </div>
          ) : (
            <div className="mx-auto max-w-4xl space-y-6">
              {messages.map((message) => (
                <article key={message.id} className={`rounded-2xl p-5 ${message.role === "USER" ? "ml-8 bg-primary/10" : "mr-4 border border-border bg-card"}`}>
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">{message.role === "USER" ? "You" : `Tutor${message.provider ? ` · ${message.provider}` : ""}`}</p>
                  {message.role === "USER" ? (
                    <p className="whitespace-pre-wrap">{message.content}</p>
                  ) : (
                    <div className="markdown-body max-w-none">
                      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>
                        {message.content || (pending ? "Thinking..." : "")}
                      </ReactMarkdown>
                    </div>
                  )}
                  {message.role === "ASSISTANT" && message.citations && message.citations.length > 0 && (
                    <div className="mt-5 border-t border-border pt-4">
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-primary">Sources</p>
                      <div className="flex flex-wrap gap-2">
                        {message.citations.map((source) => (
                          <Link key={`${source.documentId}-${source.chunkIndex}`} href={`/documents/${source.documentId}`} title={source.excerpt} className="rounded-lg border border-border px-3 py-2 text-xs text-secondary-text hover:border-primary/50">
                            [{source.citationIndex}] {source.title} · section {source.chunkIndex + 1}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                  {message.role === "ASSISTANT" && message.content && (
                    <div className="mt-4 flex gap-2">
                      <button onClick={() => copyResponse(message.content)} className="text-xs text-muted hover:text-foreground hover:cursor-pointer">Copy</button>
                      {copyMessage && <span className="text-xs text-primary">{copyMessage}</span>}
                      {!pending && message.id === messages[messages.length - 1]?.id && (
                        <button onClick={() => sendMessage(undefined, true)} className="text-xs text-muted hover:text-foreground hover:cursor-pointer">Regenerate</button>
                      )}
                    </div>
                  )}
                </article>
              ))}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        <div className="border-t border-border bg-background/90 p-4 sm:px-8">
          <div className="mx-auto max-w-4xl">
            {error && <p className="mb-3 rounded-lg bg-error-surface px-4 py-3 text-sm text-error">{error}</p>}
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <label className="text-xs text-secondary-text" htmlFor="explanation-mode">Explain as</label>
              <select id="explanation-mode" value={mode} onChange={(event) => setMode(event.target.value as ExplanationMode)} className="rounded-lg border border-border bg-sidebar px-3 py-2 text-xs">
                {modes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
              <label className="flex items-center gap-2 text-xs text-secondary-text">
                <input type="checkbox" checked={quickFollowup} onChange={(event) => setQuickFollowup(event.target.checked)} />
                Quick follow-up (Groq)
              </label>
            </div>
            {documents.length > 0 && (
              <details className="mb-3 rounded-xl border border-border bg-card p-3">
                <summary className="cursor-pointer text-xs text-secondary-text">Study documents ({selectedDocumentIds.length}/{documents.length} selected)</summary>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {documents.map((document) => (
                    <label key={document.id} className="flex items-center gap-2 truncate text-xs text-secondary-text">
                      <input
                        type="checkbox"
                        checked={selectedDocumentIds.includes(document.id)}
                        onChange={(event) =>
                          setSelectedDocumentIds((current) =>
                            event.target.checked
                              ? [...current, document.id]
                              : current.filter((id) => id !== document.id),
                          )
                        }
                      />
                      <span className="truncate">{document.title}</span>
                    </label>
                  ))}
                </div>
              </details>
            )}
            <form onSubmit={sendMessage} className="flex items-end gap-3 rounded-2xl border border-border bg-sidebar p-3">
              <textarea
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void sendMessage();
                  }
                }}
                placeholder="Ask a question about your study material..."
                rows={2}
                className="max-h-40 min-h-12 flex-1 resize-y bg-transparent px-2 py-2 text-sm outline-none placeholder:text-muted"
              />
              {pending ? (
                <button type="button" onClick={() => abortRef.current?.abort()} className="rounded-xl border border-border px-4 py-3 text-sm">Stop</button>
              ) : (
                <button type="submit" disabled={!question.trim()} className="rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-on-primary disabled:opacity-40">Send</button>
              )}
            </form>
            <p className="mt-2 text-center text-[11px] text-muted">Answers cite your selected documents when relevant; otherwise they’re identified as general knowledge.</p>
          </div>
        </div>
      </section>
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete conversation?"
        description={
          <>
            Permanently delete <strong>{deleteTarget?.title}</strong> and all
            messages in this conversation?
          </>
        }
        pending={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) void deleteConversation(deleteTarget.id);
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
