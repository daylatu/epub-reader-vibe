"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Archive,
  BookMarked,
  BookOpen,
  CircleCheck,
  Download,
  FileJson,
  FolderUp,
  LayoutGrid,
  List,
  Moon,
  Plus,
  Search,
  Sparkles,
  Sun,
  Upload,
} from "lucide-react";
import type {
  BackupPayload,
  BookMeta,
  ReadingProgress,
  ReadingStatus,
} from "@/types/epub";
import {
  deleteBook,
  exportBackupJson,
  exportFullLibraryZip,
  getAllBooks,
  getAllProgress,
  importBackupJson,
  importFullLibraryZip,
  saveParsedBook,
  updateBookMeta,
} from "@/lib/db";
import { parseEpubFile } from "@/lib/epub-parser";
import { createSampleEpubFile } from "@/lib/sample-epub";
import { formatNumber, formatRelativeTime } from "@/lib/text-utils";
import { BookCard } from "./BookCard";
import { BookDetailModal } from "./BookDetailModal";

type FilterTab = "all" | ReadingStatus | "favorite";
type SortOption = "recent" | "added" | "title" | "progress";

export function LibraryClient() {
  const [books, setBooks] = useState<BookMeta[]>([]);
  const [progressMap, setProgressMap] = useState<Record<string, ReadingProgress>>({});
  const [loading, setLoading] = useState(true);
  const [uploadingText, setUploadingText] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [isDark, setIsDark] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>("recent");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [isDragging, setIsDragging] = useState(false);
  const [backupMenuOpen, setBackupMenuOpen] = useState(false);
  const [selectedBook, setSelectedBook] = useState<BookMeta | null>(null);

  const epubInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  }, []);

  const refreshLibrary = useCallback(async () => {
    try {
      const [allBooks, allProgress] = await Promise.all([
        getAllBooks(),
        getAllProgress(),
      ]);
      const pMap: Record<string, ReadingProgress> = {};
      for (const p of allProgress) {
        pMap[p.bookId] = p;
      }
      setBooks(allBooks);
      setProgressMap(pMap);
    } catch (err) {
      console.error(err);
      showToast("error", "Không thể tải dữ liệu tủ truyện từ trình duyệt.");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    let active = true;
    const initLibrary = async () => {
      try {
        const savedTheme = localStorage.getItem("nhacac_library_dark");
        if (active && savedTheme === "true") {
          setIsDark(true);
        }
      } catch {
        // ignore
      }
      if (active) {
        await refreshLibrary();
      }
    };
    void initLibrary();
    return () => {
      active = false;
    };
  }, [refreshLibrary]);

  const toggleLibraryTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("nhacac_library_dark", String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleUploadFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = Array.from(files).filter((f) =>
        f.name.toLowerCase().endsWith(".epub")
      );
      if (list.length === 0) {
        showToast("error", "Vui lòng chọn tệp có định dạng .epub.");
        return;
      }

      let importedCount = 0;
      for (let i = 0; i < list.length; i++) {
        const file = list[i];
        setUploadingText(
          `Đang xử lý (${i + 1}/${list.length}): ${file.name}...`
        );
        try {
          const parsed = await parseEpubFile(file);
          await saveParsedBook(parsed, file);
          importedCount++;
        } catch (err) {
          console.error(err);
          const msg =
            err instanceof Error ? err.message : "Lỗi đọc file EPUB.";
          showToast("error", `${file.name}: ${msg}`);
        }
      }

      setUploadingText(null);
      if (importedCount > 0) {
        await refreshLibrary();
        showToast(
          "success",
          `Đã thêm thành công ${importedCount} truyện vào tủ sách.`
        );
      }
    },
    [refreshLibrary, showToast]
  );

  const handleLoadSample = async () => {
    setUploadingText("Đang tạo truyện mẫu...");
    try {
      const sampleFile = await createSampleEpubFile();
      const parsed = await parseEpubFile(sampleFile);
      parsed.meta.tags = ["Văn học", "Huyền huyễn"];
      await saveParsedBook(parsed, sampleFile);
      await refreshLibrary();
      showToast("success", "Đã thêm truyện mẫu 'Đêm Trăng Phố Sách Cổ'.");
    } catch (err) {
      console.error(err);
      showToast("error", "Không thể tạo truyện mẫu.");
    } finally {
      setUploadingText(null);
    }
  };

  const handleToggleFavorite = async (book: BookMeta) => {
    const updated = await updateBookMeta(book.id, {
      isFavorite: !book.isFavorite,
    });
    if (updated) {
      setBooks((prev) => prev.map((b) => (b.id === book.id ? updated : b)));
    }
  };

  const handleSaveDetailMeta = async (
    bookId: string,
    patch: Partial<BookMeta>
  ) => {
    const updated = await updateBookMeta(bookId, patch);
    if (updated) {
      setBooks((prev) => prev.map((b) => (b.id === bookId ? updated : b)));
      showToast("success", "Đã cập nhật thông tin truyện.");
    }
  };

  const handleDeleteBook = async (bookId: string) => {
    await deleteBook(bookId);
    setSelectedBook(null);
    await refreshLibrary();
    showToast("success", "Đã xóa truyện khỏi tủ sách.");
  };

  const handleExportJson = async () => {
    setBackupMenuOpen(false);
    try {
      const blob = await exportBackupJson();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tu-truyen-tien-do-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("success", "Đã xuất tệp sao lưu tiến độ & ghi chú (.json).");
    } catch {
      showToast("error", "Không thể xuất tệp JSON.");
    }
  };

  const handleExportFullZip = async () => {
    setBackupMenuOpen(false);
    setUploadingText("Đang đóng gói toàn bộ tủ truyện (.zip)...");
    try {
      const blob = await exportFullLibraryZip();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tu-truyen-full-backup-${new Date().toISOString().slice(0, 10)}.zip`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("success", "Đã xuất toàn bộ tủ truyện và file EPUB (.zip).");
    } catch (err) {
      console.error(err);
      showToast("error", "Không thể đóng gói tệp sao lưu ZIP.");
    } finally {
      setUploadingText(null);
    }
  };

  const handleImportBackup = async (file: File) => {
    setBackupMenuOpen(false);
    setUploadingText(`Đang khôi phục từ ${file.name}...`);
    try {
      if (file.name.toLowerCase().endsWith(".zip")) {
        const res = await importFullLibraryZip(file);
        await refreshLibrary();
        showToast(
          "success",
          `Khôi phục xong: thêm ${res.importedBooks} truyện, ${res.restoredBookmarks} đánh dấu.`
        );
      } else {
        const text = await file.text();
        const payload = JSON.parse(text) as BackupPayload;
        const res = await importBackupJson(payload);
        await refreshLibrary();
        showToast(
          "success",
          `Đã đồng bộ tiến độ cho ${res.matchedBooks} truyện & ${res.restoredBookmarks} đánh dấu.`
        );
      }
    } catch (err) {
      console.error(err);
      showToast(
        "error",
        err instanceof Error ? err.message : "Tệp sao lưu không hợp lệ."
      );
    } finally {
      setUploadingText(null);
    }
  };

  // Drag & drop listeners across window
  useEffect(() => {
    let dragCounter = 0;
    const onDragEnter = (e: DragEvent) => {
      e.preventDefault();
      dragCounter++;
      if (e.dataTransfer?.types.includes("Files")) {
        setIsDragging(true);
      }
    };
    const onDragOver = (e: DragEvent) => {
      e.preventDefault();
    };
    const onDragLeave = (e: DragEvent) => {
      e.preventDefault();
      dragCounter--;
      if (dragCounter <= 0) {
        dragCounter = 0;
        setIsDragging(false);
      }
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      dragCounter = 0;
      setIsDragging(false);
      if (e.dataTransfer?.files?.length) {
        handleUploadFiles(e.dataTransfer.files);
      }
    };

    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, [handleUploadFiles]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    books.forEach((b) => b.tags.forEach((t) => set.add(t)));
    return Array.from(set).sort((a, b) => a.localeCompare(b, "vi"));
  }, [books]);

  const stats = useMemo(() => {
    const reading = books.filter((b) => b.readingStatus === "reading").length;
    const completed = books.filter((b) => b.readingStatus === "completed").length;
    return { total: books.length, reading, completed };
  }, [books]);

  const latestBook = useMemo(() => {
    const readBooks = books.filter((b) => b.lastReadAt !== null);
    if (readBooks.length === 0) return null;
    return [...readBooks].sort(
      (a, b) => (b.lastReadAt ?? 0) - (a.lastReadAt ?? 0)
    )[0];
  }, [books]);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase("vi");
    const list = books.filter((b) => {
      if (activeTab === "favorite" && !b.isFavorite) return false;
      if (
        (activeTab === "unread" ||
          activeTab === "reading" ||
          activeTab === "completed") &&
        b.readingStatus !== activeTab
      ) {
        return false;
      }
      if (selectedTag && !b.tags.includes(selectedTag)) return false;
      if (q) {
        const hay = `${b.title} ${b.author} ${b.tags.join(" ")} ${b.fileName}`.toLocaleLowerCase("vi");
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === "title") return a.title.localeCompare(b.title, "vi");
      if (sortBy === "added") return b.addedAt - a.addedAt;
      if (sortBy === "progress") {
        return (
          (progressMap[b.id]?.percentage ?? 0) -
          (progressMap[a.id]?.percentage ?? 0)
        );
      }
      return (b.lastReadAt ?? b.addedAt) - (a.lastReadAt ?? a.addedAt);
    });

    return list;
  }, [books, activeTab, selectedTag, searchQuery, sortBy, progressMap]);

  return (
    <div
      className={`min-h-screen transition-colors duration-200 ${
        isDark
          ? "bg-[#121110] text-stone-100"
          : "bg-[#FAF7F2] text-stone-900"
      }`}
    >
      {/* Hidden file inputs */}
      <input
        ref={epubInputRef}
        type="file"
        accept=".epub,application/epub+zip"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            handleUploadFiles(e.target.files);
            e.target.value = "";
          }
        }}
      />
      <input
        ref={backupInputRef}
        type="file"
        accept=".json,.zip"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            handleImportBackup(f);
            e.target.value = "";
          }
        }}
      />

      {/* Full-screen Drag Overlay */}
      {isDragging && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-amber-950/75 p-6 backdrop-blur-sm">
          <div className="flex max-w-md flex-col items-center rounded-3xl border-2 border-dashed border-amber-300 bg-stone-900/90 px-10 py-12 text-center text-amber-50 shadow-2xl">
            <FolderUp className="h-14 w-14 text-amber-400" />
            <h2 className="mt-4 font-lora text-2xl font-bold">
              Thả file EPUB vào đây
            </h2>
            <p className="mt-2 text-sm text-stone-300">
              Hỗ trợ tải lên nhiều file .epub cùng lúc, tự động tách chương và ảnh bìa.
            </p>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed right-5 bottom-5 z-50 flex max-w-sm items-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium shadow-xl backdrop-blur-md ${
            toast.type === "success"
              ? "border-emerald-600/30 bg-emerald-950/90 text-emerald-100"
              : "border-rose-600/30 bg-rose-950/90 text-rose-100"
          }`}
        >
          <span>{toast.message}</span>
        </div>
      )}

      {/* Loading Progress Pill */}
      {uploadingText && (
        <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-amber-700 px-5 py-2.5 text-xs font-semibold text-white shadow-xl">
          {uploadingText}
        </div>
      )}

      {/* Top Navigation */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-md ${
          isDark
            ? "border-stone-800/80 bg-[#121110]/85"
            : "border-stone-200/80 bg-[#FAF7F2]/85"
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-700 to-stone-900 text-amber-100 shadow-sm">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-lora text-xl font-bold tracking-tight">
                Tủ Truyện EPUB
              </h1>
              <p
                className={`hidden text-xs sm:block ${
                  isDark ? "text-stone-400" : "text-stone-600"
                }`}
              >
                Trình đọc tiểu thuyết cá nhân
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Backup Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setBackupMenuOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                  isDark
                    ? "border-stone-800 bg-stone-900 text-stone-200 hover:bg-stone-800"
                    : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
                }`}
              >
                <Archive className="h-4 w-4 text-amber-600" />
                <span className="hidden sm:inline">Sao lưu</span>
              </button>

              {backupMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setBackupMenuOpen(false)}
                  />
                  <div
                    className={`absolute right-0 z-40 mt-2 w-72 rounded-2xl border p-2 shadow-2xl ${
                      isDark
                        ? "border-stone-800 bg-stone-900 text-stone-200"
                        : "border-stone-200 bg-white text-stone-800"
                    }`}
                  >
                    <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider opacity-60">
                      Đồng bộ &amp; Lưu trữ
                    </div>
                    <button
                      type="button"
                      onClick={handleExportFullZip}
                      className={`flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs transition ${
                        isDark ? "hover:bg-stone-800" : "hover:bg-stone-100"
                      }`}
                    >
                      <Download className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      <div>
                        <div className="font-semibold">
                          Xuất toàn bộ tủ truyện (.zip)
                        </div>
                        <div className="opacity-65">
                          Gồm file EPUB, tiến độ &amp; ghi chú để chuyển thiết bị
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportJson}
                      className={`flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs transition ${
                        isDark ? "hover:bg-stone-800" : "hover:bg-stone-100"
                      }`}
                    >
                      <FileJson className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <div>
                        <div className="font-semibold">
                          Xuất tiến độ &amp; đánh dấu (.json)
                        </div>
                        <div className="opacity-65">
                          Tệp nhẹ chỉ lưu lịch sử đọc &amp; cài đặt
                        </div>
                      </div>
                    </button>
                    <div className="my-1 border-t border-stone-500/15" />
                    <button
                      type="button"
                      onClick={() => backupInputRef.current?.click()}
                      className={`flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs transition ${
                        isDark ? "hover:bg-stone-800" : "hover:bg-stone-100"
                      }`}
                    >
                      <Upload className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                      <div>
                        <div className="font-semibold">
                          Khôi phục từ sao lưu (.zip / .json)
                        </div>
                        <div className="opacity-65">
                          Nhập lại truyện và tiến độ đã xuất trước đó
                        </div>
                      </div>
                    </button>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={toggleLibraryTheme}
              title={isDark ? "Giao diện sáng" : "Giao diện tối"}
              className={`rounded-xl border p-2 transition ${
                isDark
                  ? "border-stone-800 bg-stone-900 text-amber-400 hover:bg-stone-800"
                  : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
              }`}
            >
              {isDark ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => epubInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-amber-800 sm:px-4"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm EPUB</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Stats & Continue Reading Hero */}
        {books.length > 0 && (
          <section className="mb-7 grid gap-4 lg:grid-cols-3">
            {/* Quick Continue Card */}
            {latestBook ? (
              <div
                className={`relative flex items-center gap-4 overflow-hidden rounded-3xl border p-4 sm:p-5 lg:col-span-2 ${
                  isDark
                    ? "border-stone-800 bg-gradient-to-br from-stone-900 via-stone-900 to-amber-950/30"
                    : "border-amber-200/70 bg-gradient-to-br from-white via-[#FFFDF9] to-amber-50/70"
                }`}
              >
                <div className="h-28 w-20 shrink-0 overflow-hidden rounded-xl shadow-md">
                  {latestBook.coverDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={latestBook.coverDataUrl}
                      alt={latestBook.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-amber-800 to-stone-900 p-2 text-center font-lora text-xs font-bold text-amber-50">
                      {latestBook.title}
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-600/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                    <BookMarked className="h-3 w-3" />
                    Đọc tiếp gần đây ·{" "}
                    {formatRelativeTime(latestBook.lastReadAt)}
                  </div>
                  <h2 className="mt-1.5 truncate font-lora text-lg font-bold sm:text-xl">
                    {latestBook.title}
                  </h2>
                  <p
                    className={`truncate text-xs sm:text-sm ${
                      isDark ? "text-stone-400" : "text-stone-600"
                    }`}
                  >
                    {latestBook.chapters[progressMap[latestBook.id]?.chapterIndex ?? 0]?.title ??
                      "Chương 1"}
                  </p>

                  <div className="mt-3 flex items-center gap-3">
                    <div
                      className={`h-2 flex-1 overflow-hidden rounded-full ${
                        isDark ? "bg-stone-800" : "bg-stone-200"
                      }`}
                    >
                      <div
                        className="h-full rounded-full bg-amber-600 transition-all"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round(progressMap[latestBook.id]?.percentage ?? 0)
                          )}%`,
                        }}
                      />
                    </div>
                    <span className="text-xs font-semibold">
                      {Math.round(progressMap[latestBook.id]?.percentage ?? 0)}%
                    </span>
                    <Link
                      href={`/read/${encodeURIComponent(latestBook.id)}`}
                      className="shrink-0 rounded-xl bg-amber-700 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-amber-800"
                    >
                      Đọc tiếp →
                    </Link>
                  </div>
                </div>
              </div>
            ) : (
              <div
                onClick={() => epubInputRef.current?.click()}
                className={`flex cursor-pointer items-center justify-between gap-4 rounded-3xl border border-dashed p-5 transition lg:col-span-2 ${
                  isDark
                    ? "border-stone-700 bg-stone-900/50 hover:border-amber-600"
                    : "border-stone-300 bg-white/70 hover:border-amber-600"
                }`}
              >
                <div className="flex items-center gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-600/15 text-amber-600">
                    <Upload className="h-6 w-6" />
                  </div>
                  <div>
                    <h2 className="font-lora text-base font-bold">
                      Kéo thả hoặc bấm để tải thêm truyện EPUB
                    </h2>
                    <p className="text-xs opacity-70">
                      Lưu trữ trực tiếp trong trình duyệt, đọc mượt kể cả khi ngoại tuyến.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Stats Summary Card */}
            <div
              className={`grid grid-cols-3 gap-2 rounded-3xl border p-4 ${
                isDark
                  ? "border-stone-800 bg-stone-900/70"
                  : "border-stone-200 bg-white/90"
              }`}
            >
              <div className="flex flex-col justify-center rounded-2xl p-2 text-center">
                <span className="text-2xl font-bold text-amber-600">
                  {formatNumber(stats.total)}
                </span>
                <span className="mt-0.5 text-[11px] opacity-70">Tổng truyện</span>
              </div>
              <div className="flex flex-col justify-center rounded-2xl p-2 text-center">
                <span className="text-2xl font-bold text-sky-600">
                  {formatNumber(stats.reading)}
                </span>
                <span className="mt-0.5 text-[11px] opacity-70">Đang đọc</span>
              </div>
              <div className="flex flex-col justify-center rounded-2xl p-2 text-center">
                <span className="inline-flex items-center justify-center gap-1 text-2xl font-bold text-emerald-600">
                  {formatNumber(stats.completed)}
                  <CircleCheck className="h-4 w-4" />
                </span>
                <span className="mt-0.5 text-[11px] opacity-70">Hoàn thành</span>
              </div>
            </div>
          </section>
        )}

        {/* Filter & Search Toolbar */}
        {books.length > 0 && (
          <section className="mb-6 space-y-3">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              {/* Filter Tabs */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "all", label: `Tất cả (${books.length})` },
                    { id: "reading", label: "Đang đọc" },
                    { id: "unread", label: "Chưa đọc" },
                    { id: "completed", label: "Hoàn thành" },
                    { id: "favorite", label: "Yêu thích" },
                  ] as { id: FilterTab; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                      activeTab === tab.id
                        ? "bg-amber-700 text-white shadow-sm"
                        : isDark
                        ? "bg-stone-900 text-stone-300 hover:bg-stone-800"
                        : "bg-white text-stone-700 hover:bg-stone-100"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Search, Sort & View Mode */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 sm:w-64 sm:flex-initial">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 opacity-45" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm tên truyện, tác giả, nhãn..."
                    className={`w-full rounded-xl border py-2 pr-3 pl-9 text-xs outline-none focus:border-amber-600 ${
                      isDark
                        ? "border-stone-800 bg-stone-900 text-stone-100 placeholder:text-stone-500"
                        : "border-stone-200 bg-white text-stone-900 placeholder:text-stone-400"
                    }`}
                  />
                </div>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className={`rounded-xl border px-3 py-2 text-xs outline-none focus:border-amber-600 ${
                    isDark
                      ? "border-stone-800 bg-stone-900 text-stone-200"
                      : "border-stone-200 bg-white text-stone-700"
                  }`}
                >
                  <option value="recent">Đọc gần đây</option>
                  <option value="added">Mới thêm nhất</option>
                  <option value="title">Tên truyện A–Z</option>
                  <option value="progress">Tiến độ %</option>
                </select>

                <div
                  className={`flex rounded-xl border p-0.5 ${
                    isDark
                      ? "border-stone-800 bg-stone-900"
                      : "border-stone-200 bg-white"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setViewMode("grid")}
                    title="Dạng lưới bìa sách"
                    className={`rounded-lg p-1.5 transition ${
                      viewMode === "grid"
                        ? "bg-amber-600 text-white"
                        : "opacity-60 hover:opacity-100"
                    }`}
                  >
                    <LayoutGrid className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("list")}
                    title="Dạng danh sách"
                    className={`rounded-lg p-1.5 transition ${
                      viewMode === "list"
                        ? "bg-amber-600 text-white"
                        : "opacity-60 hover:opacity-100"
                    }`}
                  >
                    <List className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Tag Filter Chips */}
            {allTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] opacity-60">Thể loại:</span>
                <button
                  type="button"
                  onClick={() => setSelectedTag(null)}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] transition ${
                    selectedTag === null
                      ? "bg-stone-800 text-white dark:bg-stone-200 dark:text-stone-900"
                      : isDark
                      ? "bg-stone-900 text-stone-400 hover:bg-stone-800"
                      : "bg-stone-200/70 text-stone-600 hover:bg-stone-200"
                  }`}
                >
                  Tất cả
                </button>
                {allTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() =>
                      setSelectedTag((prev) => (prev === tag ? null : tag))
                    }
                    className={`rounded-full px-2.5 py-0.5 text-[11px] transition ${
                      selectedTag === tag
                        ? "bg-amber-700 text-white"
                        : isDark
                        ? "bg-stone-900 text-stone-300 hover:bg-stone-800"
                        : "bg-white text-stone-700 hover:bg-stone-100"
                    }`}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Library Body */}
        {loading ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className={`aspect-[2/3] animate-pulse rounded-2xl ${
                  isDark ? "bg-stone-900" : "bg-stone-200/70"
                }`}
              />
            ))}
          </div>
        ) : books.length === 0 ? (
          <section
            className={`mx-auto my-8 max-w-2xl rounded-3xl border-2 border-dashed p-8 text-center sm:p-12 ${
              isDark
                ? "border-stone-800 bg-stone-900/50"
                : "border-stone-300 bg-white/80"
            }`}
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-600/15 text-amber-600">
              <BookOpen className="h-8 w-8" />
            </div>
            <h2 className="mt-5 font-lora text-2xl font-bold">
              Tủ truyện của bạn đang trống
            </h2>
            <p
              className={`mx-auto mt-2.5 max-w-md text-sm leading-relaxed ${
                isDark ? "text-stone-400" : "text-stone-600"
              }`}
            >
              Kéo thả file tiểu thuyết <strong>.epub</strong> vào đây hoặc tải
              lên từ máy tính / điện thoại. Toàn bộ truyện và tiến độ đọc được
              lưu trực tiếp an toàn trong trình duyệt của bạn.
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => epubInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-2xl bg-amber-700 px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-amber-800"
              >
                <Upload className="h-4 w-4" />
                Chọn file EPUB từ máy
              </button>

              <button
                type="button"
                onClick={handleLoadSample}
                className={`inline-flex items-center gap-2 rounded-2xl border px-5 py-3 text-sm font-medium transition ${
                  isDark
                    ? "border-stone-700 bg-stone-800 text-stone-200 hover:bg-stone-700"
                    : "border-stone-300 bg-white text-stone-800 hover:bg-stone-50"
                }`}
              >
                <Sparkles className="h-4 w-4 text-amber-600" />
                Tải truyện mẫu đọc thử
              </button>
            </div>
          </section>
        ) : filteredBooks.length === 0 ? (
          <div className="py-16 text-center">
            <p className="font-lora text-lg font-medium opacity-75">
              Không tìm thấy truyện nào phù hợp với bộ lọc hiện tại.
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveTab("all");
                setSelectedTag(null);
                setSearchQuery("");
              }}
              className="mt-3 text-xs font-semibold text-amber-600 hover:underline"
            >
              Xóa bộ lọc
            </button>
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {filteredBooks.map((book) => (
              <BookCard
                key={book.id}
                book={book}
                progress={progressMap[book.id]}
                viewMode="grid"
                isDark={isDark}
                onToggleFavorite={handleToggleFavorite}
                onOpenDetail={setSelectedBook}
              />
            ))}
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {filteredBooks.map((book) => (
              <BookCard
                key={book.id}
                book={book}
                progress={progressMap[book.id]}
                viewMode="list"
                isDark={isDark}
                onToggleFavorite={handleToggleFavorite}
                onOpenDetail={setSelectedBook}
              />
            ))}
          </div>
        )}
      </main>

      {selectedBook && (
        <BookDetailModal
          book={selectedBook}
          progress={progressMap[selectedBook.id]}
          isDark={isDark}
          onClose={() => setSelectedBook(null)}
          onSaveMeta={handleSaveDetailMeta}
          onDeleteBook={handleDeleteBook}
        />
      )}
    </div>
  );
}
