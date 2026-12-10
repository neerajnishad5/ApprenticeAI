export type StudyChunkInput = {
  id: string;
  chunkIndex: number;
  content: string;
};

export type StudyDocumentChunks = {
  id: string;
  title: string;
  chunks: StudyChunkInput[];
};

export type SelectedStudyChunk = {
  documentId: string;
  documentTitle: string;
  chunkId: string;
  chunkIndex: number;
  content: string;
};

export function sampleStudyChunks(
  documents: StudyDocumentChunks[],
  maxChunks: number,
  maxCharacters: number,
): SelectedStudyChunk[] {
  const quotas = documents.map(() => 0);
  let remaining = maxChunks;
  while (remaining > 0) {
    let allocated = false;
    for (let index = 0; index < documents.length && remaining > 0; index += 1) {
      if (quotas[index] >= documents[index].chunks.length) continue;
      quotas[index] += 1;
      remaining -= 1;
      allocated = true;
    }
    if (!allocated) break;
  }

  const sampled = documents.map((document, documentIndex) => {
    const quota = quotas[documentIndex];
    return Array.from({ length: quota }, (_, index) => {
      const position =
        quota === 1
          ? 0
          : Math.round((index * (document.chunks.length - 1)) / (quota - 1));
      const chunk = document.chunks[position];
      return {
        documentId: document.id,
        documentTitle: document.title,
        chunkId: chunk.id,
        chunkIndex: chunk.chunkIndex,
        content: chunk.content,
      };
    });
  });

  const sources: SelectedStudyChunk[] = [];
  let totalCharacters = 0;
  const maxQuota = Math.max(0, ...quotas);
  for (let sampleIndex = 0; sampleIndex < maxQuota; sampleIndex += 1) {
    for (const documentSources of sampled) {
      const source = documentSources[sampleIndex];
      if (!source) continue;
      const remainingCharacters = maxCharacters - totalCharacters;
      if (remainingCharacters <= 0) return sources;
      const content = source.content.slice(0, remainingCharacters);
      if (!content) continue;
      sources.push({ ...source, content });
      totalCharacters += content.length;
      if (sources.length >= maxChunks || totalCharacters >= maxCharacters) {
        return sources;
      }
    }
  }
  return sources;
}
