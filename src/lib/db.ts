import JSZip from "jszip";
import type {
  BackupPayload,
  BookMeta,
  BookmarkItem,
  ParsedEpubResult,
  ReaderSettings,
  ReadingProgress,
  StoredAsset,
  StoredChapter,
  StoredEpubFile,
} from "@/types/epub";
import { DEFAULT_READER_SETTINGS } from "./constants";
import { parseEpubFile } from "./epub-parser";

const DB_NAME = "nhacac_epub_reader_db";
const DB_VERSION = 1;
const SETTINGS_LOCAL_KEY = "nhacac_reader_settings_v1";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("Trình duyệt không hỗ trợ IndexedDB."));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("books")) {
        db.createObjectStore("books", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("chapters")) {
        const store = db.createObjectStore("chapters", { keyPath: "id" });
        store.createIndex("byBookId", "bookId", { unique: false });
      }
      if (!db.objectStoreNames.contains("assets")) {
        const store = db.createObjectStore("assets", { keyPath: "id" });
        store.createIndex("byBookId", "bookId", { unique: false });
      }
      if (!db.objectStoreNames.contains("epubFiles")) {
        db.createObjectStore("epubFiles", { keyPath: "bookId" });
      }
      if (!db.objectStoreNames.contains("progress")) {
        db.createObjectStore("progress", { keyPath: "bookId" });
      }
      if (!db.objectStoreNames.contains("bookmarks")) {
        const store = db.createObjectStore("bookmarks", { keyPath: "id" });
        store.createIndex("byBookId", "bookId", { unique: false });
      }
      if (!db.objectStoreNames.contains("settings")) {
        db.createObjectStore("settings", { keyPath: "key" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Không mở được IndexedDB."));
  });
}

function idbReq<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Lỗi IndexedDB."));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Transaction thất bại."));
    tx.onabort = () => reject(tx.error ?? new Error("Transaction bị hủy."));
  });
}

function deleteByBookIndex(store: IDBObjectStore, bookId: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const idx = store.index("byBookId");
    const req = idx.openCursor(IDBKeyRange.only(bookId));
    req.onsuccess = () => {
      const cursor = req.result;
      if (cursor) {
        cursor.delete();
        cursor.continue();
      } else {
        resolve();
      }
    };
    req.onerror = () => reject(req.error);
  });
}

export async function saveParsedBook(
  parsed: ParsedEpubResult,
  rawFile: Blob
): Promise<BookMeta> {
  const db = await openDatabase();
  const tx = db.transaction(
    ["books", "chapters", "assets", "epubFiles", "progress"],
    "readwrite"
  );
  const done = txDone(tx);

  tx.objectStore("books").put(parsed.meta);

  const chapterStore = tx.objectStore("chapters");
  for (const ch of parsed.chapters) {
    chapterStore.put(ch);
  }

  const assetStore = tx.objectStore("assets");
  for (const asset of parsed.assets) {
    assetStore.put(asset);
  }

  const epubRecord: StoredEpubFile = {
    bookId: parsed.meta.id,
    fileName: parsed.meta.fileName,
    blob: rawFile,
  };
  tx.objectStore("epubFiles").put(epubRecord);

  const initialProgress: ReadingProgress = {
    bookId: parsed.meta.id,
    chapterIndex: 0,
    scrollRatio: 0,
    pageIndex: 0,
    totalPagesInChapter: 1,
    percentage: 0,
    updatedAt: Date.now(),
    readingTimeSeconds: 0,
  };
  tx.objectStore("progress").put(initialProgress);

  await done;
  db.close();
  return parsed.meta;
}

export async function getAllBooks(): Promise<BookMeta[]> {
  const db = await openDatabase();
  const tx = db.transaction("books", "readonly");
  const books = await idbReq<BookMeta[]>(tx.objectStore("books").getAll());
  db.close();
  return books.sort((a, b) => (b.lastReadAt ?? b.addedAt) - (a.lastReadAt ?? a.addedAt));
}

export async function getBook(bookId: string): Promise<BookMeta | null> {
  const db = await openDatabase();
  const tx = db.transaction("books", "readonly");
  const book = await idbReq<BookMeta | undefined>(tx.objectStore("books").get(bookId));
  db.close();
  return book ?? null;
}

export async function updateBookMeta(
  bookId: string,
  patch: Partial<BookMeta>
): Promise<BookMeta | null> {
  const db = await openDatabase();
  const tx = db.transaction("books", "readwrite");
  const done = txDone(tx);
  const store = tx.objectStore("books");
  const existing = await idbReq<BookMeta | undefined>(store.get(bookId));
  if (!existing) {
    await done;
    db.close();
    return null;
  }
  const updated: BookMeta = { ...existing, ...patch, id: existing.id };
  store.put(updated);
  await done;
  db.close();
  return updated;
}

export async function deleteBook(bookId: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(
    ["books", "chapters", "assets", "epubFiles", "progress", "bookmarks"],
    "readwrite"
  );
  const done = txDone(tx);

  tx.objectStore("books").delete(bookId);
  tx.objectStore("epubFiles").delete(bookId);
  tx.objectStore("progress").delete(bookId);

  await Promise.all([
    deleteByBookIndex(tx.objectStore("chapters"), bookId),
    deleteByBookIndex(tx.objectStore("assets"), bookId),
    deleteByBookIndex(tx.objectStore("bookmarks"), bookId),
    done,
  ]);

  db.close();
}

export async function getChapter(
  bookId: string,
  chapterIndex: number
): Promise<StoredChapter | null> {
  const db = await openDatabase();
  const tx = db.transaction("chapters", "readonly");
  const ch = await idbReq<StoredChapter | undefined>(
    tx.objectStore("chapters").get(`${bookId}::${chapterIndex}`)
  );
  db.close();
  return ch ?? null;
}

export async function getAllChaptersForBook(bookId: string): Promise<StoredChapter[]> {
  const db = await openDatabase();
  const tx = db.transaction("chapters", "readonly");
  const idx = tx.objectStore("chapters").index("byBookId");
  const chapters = await idbReq<StoredChapter[]>(idx.getAll(IDBKeyRange.only(bookId)));
  db.close();
  return chapters.sort((a, b) => a.chapterIndex - b.chapterIndex);
}

export async function getAssetsForBook(bookId: string): Promise<StoredAsset[]> {
  const db = await openDatabase();
  const tx = db.transaction("assets", "readonly");
  const idx = tx.objectStore("assets").index("byBookId");
  const assets = await idbReq<StoredAsset[]>(idx.getAll(IDBKeyRange.only(bookId)));
  db.close();
  return assets;
}

export async function getEpubFile(bookId: string): Promise<StoredEpubFile | null> {
  const db = await openDatabase();
  const tx = db.transaction("epubFiles", "readonly");
  const rec = await idbReq<StoredEpubFile | undefined>(
    tx.objectStore("epubFiles").get(bookId)
  );
  db.close();
  return rec ?? null;
}

export async function getProgress(bookId: string): Promise<ReadingProgress | null> {
  const db = await openDatabase();
  const tx = db.transaction("progress", "readonly");
  const prog = await idbReq<ReadingProgress | undefined>(
    tx.objectStore("progress").get(bookId)
  );
  db.close();
  return prog ?? null;
}

export async function getAllProgress(): Promise<ReadingProgress[]> {
  const db = await openDatabase();
  const tx = db.transaction("progress", "readonly");
  const list = await idbReq<ReadingProgress[]>(tx.objectStore("progress").getAll());
  db.close();
  return list;
}

export async function saveProgress(progress: ReadingProgress): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction("progress", "readwrite");
  const done = txDone(tx);
  tx.objectStore("progress").put(progress);
  await done;
  db.close();
}

export async function getBookmarksForBook(bookId: string): Promise<BookmarkItem[]> {
  const db = await openDatabase();
  const tx = db.transaction("bookmarks", "readonly");
  const idx = tx.objectStore("bookmarks").index("byBookId");
  const list = await idbReq<BookmarkItem[]>(idx.getAll(IDBKeyRange.only(bookId)));
  db.close();
  return list.sort((a, b) => a.chapterIndex - b.chapterIndex || a.createdAt - b.createdAt);
}

export async function getAllBookmarks(): Promise<BookmarkItem[]> {
  const db = await openDatabase();
  const tx = db.transaction("bookmarks", "readonly");
  const list = await idbReq<BookmarkItem[]>(tx.objectStore("bookmarks").getAll());
  db.close();
  return list;
}

export async function saveBookmark(item: BookmarkItem): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction("bookmarks", "readwrite");
  const done = txDone(tx);
  tx.objectStore("bookmarks").put(item);
  await done;
  db.close();
}

export async function deleteBookmark(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction("bookmarks", "readwrite");
  const done = txDone(tx);
  tx.objectStore("bookmarks").delete(id);
  await done;
  db.close();
}

export async function getReaderSettings(): Promise<ReaderSettings> {
  if (typeof window !== "undefined") {
    try {
      const cached = localStorage.getItem(SETTINGS_LOCAL_KEY);
      if (cached) {
        return { ...DEFAULT_READER_SETTINGS, ...JSON.parse(cached) };
      }
    } catch {
      // ignore localStorage errors
    }
  }
  try {
    const db = await openDatabase();
    const tx = db.transaction("settings", "readonly");
    const rec = await idbReq<{ key: string; value: ReaderSettings } | undefined>(
      tx.objectStore("settings").get("readerSettings")
    );
    db.close();
    if (rec?.value) {
      return { ...DEFAULT_READER_SETTINGS, ...rec.value };
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_READER_SETTINGS };
}

export async function saveReaderSettings(settings: ReaderSettings): Promise<void> {
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(SETTINGS_LOCAL_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }
  const db = await openDatabase();
  const tx = db.transaction("settings", "readwrite");
  const done = txDone(tx);
  tx.objectStore("settings").put({ key: "readerSettings", value: settings });
  await done;
  db.close();
}

export async function buildBackupPayload(): Promise<BackupPayload> {
  const [books, progress, bookmarks, settings] = await Promise.all([
    getAllBooks(),
    getAllProgress(),
    getAllBookmarks(),
    getReaderSettings(),
  ]);

  return {
    version: 1,
    exportedAt: Date.now(),
    app: "nha-cac-epub",
    booksMeta: books.map((b) => ({
      id: b.id,
      title: b.title,
      author: b.author,
      description: b.description,
      tags: b.tags,
      readingStatus: b.readingStatus,
      isFavorite: b.isFavorite,
      fileName: b.fileName,
      fileSize: b.fileSize,
      lastReadAt: b.lastReadAt,
    })),
    progress,
    bookmarks,
    settings,
  };
}

export async function exportBackupJson(): Promise<Blob> {
  const payload = await buildBackupPayload();
  return new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
}

export async function exportFullLibraryZip(): Promise<Blob> {
  const [payload, books] = await Promise.all([buildBackupPayload(), getAllBooks()]);
  const zip = new JSZip();
  zip.file("backup-metadata.json", JSON.stringify(payload, null, 2));

  for (const book of books) {
    const epubRec = await getEpubFile(book.id);
    if (epubRec) {
      zip.file(`books/${book.id}.epub`, epubRec.blob);
    }
  }

  return await zip.generateAsync({ type: "blob" });
}

export async function importBackupJson(payload: BackupPayload): Promise<{
  matchedBooks: number;
  restoredBookmarks: number;
}> {
  if (!payload || payload.app !== "nha-cac-epub" || payload.version !== 1) {
    throw new Error("Tệp sao lưu JSON không đúng định dạng của Nhã Các.");
  }

  const existingBooks = await getAllBooks();
  const idRemap = new Map<string, string>();

  for (const entry of payload.booksMeta ?? []) {
    const matched =
      existingBooks.find((b) => b.id === entry.id) ??
      existingBooks.find(
        (b) =>
          b.title === entry.title &&
          (b.fileSize === entry.fileSize || b.fileName === entry.fileName)
      );
    if (matched) {
      idRemap.set(entry.id, matched.id);
      await updateBookMeta(matched.id, {
        tags: entry.tags,
        readingStatus: entry.readingStatus,
        isFavorite: entry.isFavorite,
        lastReadAt: entry.lastReadAt,
      });
    }
  }

  for (const prog of payload.progress ?? []) {
    const targetBookId = idRemap.get(prog.bookId);
    if (targetBookId) {
      await saveProgress({ ...prog, bookId: targetBookId });
    }
  }

  let restoredBookmarks = 0;
  for (const bm of payload.bookmarks ?? []) {
    const targetBookId = idRemap.get(bm.bookId);
    if (targetBookId) {
      await saveBookmark({ ...bm, bookId: targetBookId });
      restoredBookmarks++;
    }
  }

  if (payload.settings) {
    await saveReaderSettings({ ...DEFAULT_READER_SETTINGS, ...payload.settings });
  }

  return {
    matchedBooks: idRemap.size,
    restoredBookmarks,
  };
}

export async function importFullLibraryZip(file: File): Promise<{
  importedBooks: number;
  restoredBookmarks: number;
}> {
  const zip = await JSZip.loadAsync(file);
  const metaFile = zip.file("backup-metadata.json");
  if (!metaFile) {
    throw new Error("Tệp ZIP thiếu backup-metadata.json.");
  }

  const payload = JSON.parse(await metaFile.async("text")) as BackupPayload;
  const existingBooks = await getAllBooks();
  const idRemap = new Map<string, string>();
  let importedBooks = 0;

  for (const entry of payload.booksMeta ?? []) {
    const alreadyExists =
      existingBooks.find((b) => b.id === entry.id) ??
      existingBooks.find(
        (b) => b.title === entry.title && b.fileSize === entry.fileSize
      );

    if (alreadyExists) {
      idRemap.set(entry.id, alreadyExists.id);
      await updateBookMeta(alreadyExists.id, {
        tags: entry.tags,
        readingStatus: entry.readingStatus,
        isFavorite: entry.isFavorite,
        lastReadAt: entry.lastReadAt,
      });
      continue;
    }

    const epubEntry = zip.file(`books/${entry.id}.epub`);
    if (!epubEntry) continue;

    const blob = await epubEntry.async("blob");
    const epubFile = new File([blob], entry.fileName || `${entry.title}.epub`, {
      type: "application/epub+zip",
    });
    const parsed = await parseEpubFile(epubFile);
    parsed.meta.title = entry.title || parsed.meta.title;
    parsed.meta.author = entry.author || parsed.meta.author;
    parsed.meta.description = entry.description || parsed.meta.description;
    parsed.meta.tags = entry.tags ?? [];
    parsed.meta.readingStatus = entry.readingStatus ?? "unread";
    parsed.meta.isFavorite = Boolean(entry.isFavorite);
    parsed.meta.lastReadAt = entry.lastReadAt ?? null;

    await saveParsedBook(parsed, blob);
    idRemap.set(entry.id, parsed.meta.id);
    importedBooks++;
  }

  for (const prog of payload.progress ?? []) {
    const targetBookId = idRemap.get(prog.bookId);
    if (targetBookId) {
      await saveProgress({ ...prog, bookId: targetBookId });
    }
  }

  let restoredBookmarks = 0;
  for (const bm of payload.bookmarks ?? []) {
    const targetBookId = idRemap.get(bm.bookId);
    if (targetBookId) {
      await saveBookmark({ ...bm, bookId: targetBookId });
      restoredBookmarks++;
    }
  }

  if (payload.settings) {
    await saveReaderSettings({ ...DEFAULT_READER_SETTINGS, ...payload.settings });
  }

  return { importedBooks, restoredBookmarks };
}
