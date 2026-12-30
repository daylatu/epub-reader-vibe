export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

export function estimateReadingMinutes(wordCount: number): number {
  // Average Vietnamese silent reading speed ~230 words/min
  return Math.max(1, Math.round(wordCount / 230));
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat("vi-VN").format(n);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatRelativeTime(timestamp: number | null): string {
  if (!timestamp) return "Chưa mở";
  const diff = Date.now() - timestamp;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "Vừa xong";
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} ngày trước`;
  return new Date(timestamp).toLocaleDateString("vi-VN");
}

export function formatReadingDuration(totalSeconds: number): string {
  if (totalSeconds < 60) return `${totalSeconds} giây`;
  const mins = Math.floor(totalSeconds / 60);
  if (mins < 60) return `${mins} phút`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hrs} giờ ${remMins} phút` : `${hrs} giờ`;
}

/**
 * Optional light cleanup for noisy converter EPUBs (excess whitespace, broken punctuation spacing,
 * empty filler paragraphs).
 */
export function applyConverterCleanup(html: string): string {
  return html
    .replace(/<p[^>]*>\s*(?:&nbsp;|\u00A0|\s)*<\/p>/gi, "")
    .replace(/\u00A0+/g, " ")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([,.;:!?…])/g, "$1");
}

export interface SearchHit {
  chapterIndex: number;
  chapterTitle: string;
  matchCount: number;
  snippet: string;
  matchStartInSnippet: number;
  matchLength: number;
}

export function searchChapterText(
  chapterIndex: number,
  chapterTitle: string,
  text: string,
  rawQuery: string
): SearchHit | null {
  const query = rawQuery.trim();
  if (!query) return null;

  const lowerText = text.toLocaleLowerCase("vi");
  const lowerQuery = query.toLocaleLowerCase("vi");

  const firstIdx = lowerText.indexOf(lowerQuery);
  if (firstIdx === -1) return null;

  // Count matches up to 100
  let count = 0;
  let cursor = 0;
  while (cursor < lowerText.length) {
    const found = lowerText.indexOf(lowerQuery, cursor);
    if (found === -1) break;
    count++;
    cursor = found + lowerQuery.length;
    if (count >= 99) break;
  }

  const contextBefore = 55;
  const contextAfter = 95;
  const start = Math.max(0, firstIdx - contextBefore);
  const end = Math.min(text.length, firstIdx + query.length + contextAfter);

  const prefix = start > 0 ? "…" : "";
  const suffix = end < text.length ? "…" : "";
  const snippet = prefix + text.slice(start, end).trim() + suffix;

  const trimmedLead = text.slice(start, firstIdx).length - text.slice(start, firstIdx).trimStart().length;
  const matchStartInSnippet = prefix.length + (firstIdx - start - trimmedLead);

  return {
    chapterIndex,
    chapterTitle,
    matchCount: count,
    snippet,
    matchStartInSnippet: Math.max(0, matchStartInSnippet),
    matchLength: query.length,
  };
}

export interface SpeakableSegment {
  blockIndex: number;
  text: string;
}

/**
 * Splits a rendered chapter container's blocks into <= 240-char segments so browser
 * SpeechSynthesis engines never hit the Chrome ~15s silent timeout bug.
 */
export function extractSpeakableSegmentsFromRoot(
  rootEl: HTMLElement
): SpeakableSegment[] {
  const blocks = rootEl.querySelectorAll<HTMLElement>("[data-block-idx]");
  const segments: SpeakableSegment[] = [];

  blocks.forEach((el) => {
    const idxAttr = el.getAttribute("data-block-idx");
    if (!idxAttr) return;
    const blockIndex = Number(idxAttr);
    const rawText = (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
    if (!rawText) return;

    if (rawText.length <= 240) {
      segments.push({ blockIndex, text: rawText });
      return;
    }

    // Split long paragraphs by sentence boundaries
    const sentenceParts = rawText.split(/(?<=[.!?…])\s+/);
    let buffer = "";
    for (const part of sentenceParts) {
      if (!part.trim()) continue;
      if ((buffer + " " + part).trim().length <= 240) {
        buffer = buffer ? `${buffer} ${part}` : part;
      } else {
        if (buffer) segments.push({ blockIndex, text: buffer });
        if (part.length <= 240) {
          buffer = part;
        } else {
          // Hard split very long unpunctuated run
          for (let i = 0; i < part.length; i += 220) {
            segments.push({
              blockIndex,
              text: part.slice(i, i + 220).trim(),
            });
          }
          buffer = "";
        }
      }
    }
    if (buffer) segments.push({ blockIndex, text: buffer });
  });

  return segments;
}
