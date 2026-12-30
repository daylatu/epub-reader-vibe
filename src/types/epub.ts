export type ReadingStatus = "unread" | "reading" | "completed";

export type ReaderTheme = "light" | "sepia" | "sage" | "dark" | "amoled";

export type ReaderFontFamily =
  | "lora"
  | "noto-serif"
  | "merriweather"
  | "vietnam"
  | "system-serif"
  | "mono";

export type ReadingMode = "vertical" | "paginated";

export type TextAlignMode = "left" | "justify";

export type BookmarkColor = "amber" | "emerald" | "sky" | "rose";

export interface TocItem {
  id: string;
  label: string;
  chapterIndex: number;
  fragment?: string;
  children: TocItem[];
}

export interface ChapterSummary {
  index: number;
  id: string;
  href: string;
  title: string;
  wordCount: number;
}

export interface BookMeta {
  id: string;
  title: string;
  author: string;
  description: string;
  language: string;
  publisher: string;
  coverDataUrl: string | null;
  chapterCount: number;
  totalWords: number;
  toc: TocItem[];
  chapters: ChapterSummary[];
  readingStatus: ReadingStatus;
  isFavorite: boolean;
  tags: string[];
  addedAt: number;
  lastReadAt: number | null;
  fileSize: number;
  fileName: string;
}

export interface StoredChapter {
  id: string; // `${bookId}::${chapterIndex}`
  bookId: string;
  chapterIndex: number;
  href: string;
  title: string;
  html: string;
  text: string;
  wordCount: number;
}

export interface StoredAsset {
  id: string; // `${bookId}::${path}`
  bookId: string;
  path: string;
  mimeType: string;
  blob: Blob;
}

export interface StoredEpubFile {
  bookId: string;
  fileName: string;
  blob: Blob;
}

export interface ReadingProgress {
  bookId: string;
  chapterIndex: number;
  scrollRatio: number; // 0..1 within chapter
  pageIndex: number; // 0-based page in paginated mode
  totalPagesInChapter: number;
  percentage: number; // 0..100 across entire book
  updatedAt: number;
  readingTimeSeconds: number;
}

export interface BookmarkItem {
  id: string;
  bookId: string;
  chapterIndex: number;
  chapterTitle: string;
  paragraphIndex: number;
  excerpt: string;
  note: string;
  color: BookmarkColor;
  createdAt: number;
}

export interface ReaderSettings {
  theme: ReaderTheme;
  fontFamily: ReaderFontFamily;
  fontSize: number; // px, 14..30
  lineHeight: number; // 1.3..2.3
  paragraphSpacing: number; // em, 0.5..2.0
  maxWidth: number; // px, 560..1040
  textAlign: TextAlignMode;
  indentFirstLine: boolean;
  readingMode: ReadingMode;
  cleanConverterText: boolean;
  autoNextChapter: boolean;
  ttsRate: number; // 0.6..2.0
  ttsVoiceUri: string;
}

export interface BackupBookEntry {
  id: string;
  title: string;
  author: string;
  description: string;
  tags: string[];
  readingStatus: ReadingStatus;
  isFavorite: boolean;
  fileName: string;
  fileSize: number;
  lastReadAt: number | null;
}

export interface BackupPayload {
  version: 1;
  exportedAt: number;
  app: "nha-cac-epub";
  booksMeta: BackupBookEntry[];
  progress: ReadingProgress[];
  bookmarks: BookmarkItem[];
  settings: ReaderSettings;
}

export interface ParsedEpubResult {
  meta: BookMeta;
  chapters: StoredChapter[];
  assets: StoredAsset[];
}
