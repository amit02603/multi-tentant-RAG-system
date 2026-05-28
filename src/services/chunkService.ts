// Sliding window text chunker.
// Words-based (not character-based) for more natural chunk boundaries.
export function chunkText(
  text: string,
  chunkSize = 500,
  overlap = 50
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const chunks: string[] = [];

  if (words.length === 0) return [];

  let start = 0;

  while (start < words.length) {
    const end = Math.min(start + chunkSize, words.length);
    const chunk = words.slice(start, end).join(' ').trim();

    if (chunk.length > 0) {
      chunks.push(chunk);
    }

    if (end >= words.length) break;
    start += chunkSize - overlap;
  }

  return chunks;
}
