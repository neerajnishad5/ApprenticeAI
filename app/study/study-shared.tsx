import Link from "next/link";

export type StudyDocument = { id: string; title: string };

type SourceReference = {
  documentId: string;
  documentTitle: string;
  chunkId?: string;
  chunkIndex?: number;
  excerpt: string;
};

export function SourceReferences({ sources }: { sources: unknown }) {
  if (!Array.isArray(sources)) return null;
  const references = sources.filter(
    (source): source is SourceReference =>
      typeof source === "object" &&
      source !== null &&
      "documentId" in source &&
      "documentTitle" in source &&
      "excerpt" in source &&
      typeof source.documentId === "string" &&
      typeof source.documentTitle === "string" &&
      typeof source.excerpt === "string",
  );
  if (!references.length) return null;
  return (
    <details className="mt-4 rounded-lg bg-sidebar p-3 text-sm">
      <summary className="cursor-pointer font-medium text-primary">
        Sources ({references.length})
      </summary>
      <ul className="mt-2 space-y-2">
        {references.map((source, index) => (
          <li key={`${source.chunkId ?? source.documentId}-${index}`} className="text-secondary-text">
            <Link
              href={`/documents/${source.documentId}`}
              className="font-medium text-primary hover:underline"
            >
              {source.documentTitle}
            </Link>
            <p className="mt-1 text-xs">{source.excerpt}</p>
          </li>
        ))}
      </ul>
    </details>
  );
}

export async function readApiError(response: Response, fallback: string) {
  const data = (await response.json().catch(() => null)) as
    | { error?: string }
    | null;
  return data?.error ?? fallback;
}

export async function waitForStudyJob(jobId: string) {
  const deadline = Date.now() + 5 * 60 * 1000;
  while (Date.now() < deadline) {
    const response = await fetch(`/api/study/jobs/${jobId}`);
    if (!response.ok) {
      throw new Error(await readApiError(response, "Unable to check generation status."));
    }
    const data = (await response.json()) as {
      job: {
        status: "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED";
        error: string | null;
        result: { resourceType: string; resourceIds: string[] } | null;
      };
    };
    if (data.job.status === "COMPLETED" && data.job.result) return data.job.result;
    if (data.job.status === "FAILED") {
      throw new Error(data.job.error ?? "Study material generation failed.");
    }
    await new Promise((resolve) => window.setTimeout(resolve, 1500));
  }
  throw new Error("Generation is still running. Check this page again shortly.");
}
