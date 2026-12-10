export function cleanExtractedText(text: string) {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[^\S\n]{2,}/g, " ")
    .trim();
}

export function chunkText(text: string, maxCharacters = 1800) {
  if (!text) return [];

  const paragraphs = text.split(/\n{2,}/);
  const chunks: string[] = [];
  let current = "";

  for (const paragraph of paragraphs) {
    const part = paragraph.trim();
    if (!part) continue;

    if (part.length > maxCharacters) {
      if (current) {
        chunks.push(current);
        current = "";
      }
      for (let index = 0; index < part.length; index += maxCharacters) {
        chunks.push(part.slice(index, index + maxCharacters).trim());
      }
      continue;
    }

    if (!current) {
      current = part;
    } else if (`${current}\n\n${part}`.length <= maxCharacters) {
      current = `${current}\n\n${part}`;
    } else {
      chunks.push(current);
      current = part;
    }
  }

  if (current) chunks.push(current);
  return chunks;
}
