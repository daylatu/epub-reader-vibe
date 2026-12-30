"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ListTree,
  ScrollText,
  Search,
  SlidersHorizontal,
  Volume2,
} from "lucide-react";
import type {
  BookmarkColor,
  BookmarkItem,
  BookMeta,
  ReaderSettings,
  ReadingProgress,
  StoredChapter,
} from "@/types/epub";
import {
  DEFAULT_READER_SETTINGS,
  READER_FONTS,
  READER_THEMES,
} from "@/lib/constants";
import {
  deleteBookmark,
  getAssetsForBook,
  getBook,
  getBookmarksForBook,
  getChapter,
  getProgress,
  getReaderSettings,
  saveBookmark,
  saveProgress,
  saveReaderSettings,
  updateBookMeta,
} from "@/lib/db";
import {
  applyConverterCleanup,
  extractSpeakableSegmentsFromRoot,
  type SpeakableSegment,
} from "@/lib/text-utils";
import { BookmarkModal } from "./BookmarkModal";
import { PaginatedBookView } from "./PaginatedBookView";
import { SearchDrawer } from "./SearchDrawer";
import { SettingsPanel } from "./SettingsPanel";
import { TocDrawer } from "./TocDrawer";
import { TtsBar } from "./TtsBar";
import { VerticalChapterView } from "./VerticalChapterView";

interface ReaderShellProps {
  bookId: string;
}

export function ReaderShell({ bookId }: ReaderShellProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [book, setBook] = useState<BookMeta | null>(null);
  const [chapter, setChapter] = useState<StoredChapter | null>(null);
  const [settings, setSettings] = useState<ReaderSettings>(
    DEFAULT_READER_SETTINGS
  );
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [assetUrlMap, setAssetUrlMap] = useState<Map<string, string>>(
    () => new Map()
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Position & Navigation State
  const [chapterIndex, setChapterIndex] = useState(0);
  const [restoreScrollRatio, setRestoreScrollRatio] = useState<number | null>(
    null
  );
  const [initialPageIndex, setInitialPageIndex] = useState(0);
  const [startAtLastPage, setStartAtLastPage] = useState(false);
  const [targetFragment, setTargetFragment] = useState<string | undefined>(
    undefined
  );
  const [targetParagraphIndex, setTargetParagraphIndex] = useState<
    number | null
  >(null);
  const [visibleBlockIndex, setVisibleBlockIndex] = useState(0);

  // Progress counters
  const [overallPercent, setOverallPercent] = useState(0);
  const [readingTimeSeconds, setReadingTimeSeconds] = useState(0);
  const [paginatedInfo, setPaginatedInfo] = useState({ page: 0, total: 1 });
  const latestRatioRef = useRef(0);
  const latestPageRef = useRef({ page: 0, total: 1 });
  const readingTimeRef = useRef(0);
  const chapterIndexRef = useRef(0);
  useEffect(() => {
    chapterIndexRef.current = chapterIndex;
  }, [chapterIndex]);

  // Panels & UI Chrome
  const [barsVisible, setBarsVisible] = useState(true);
  const [tocOpen, setTocOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [bookmarkModalState, setBookmarkModalState] = useState<{
    open: boolean;
    paragraphIndex: number;
    excerpt: string;
  }>({ open: false, paragraphIndex: 0, excerpt: "" });

  // TTS State
  const [ttsOpen, setTtsOpen] = useState(false);
  const [ttsSegments, setTtsSegments] = useState<SpeakableSegment[]>([]);
  const [ttsSegmentIdx, setTtsSegmentIdx] = useState(0);
  const [ttsPlaying, setTtsPlaying] = useState(false);
  const [ttsPaused, setTtsPaused] = useState(false);
  const [activeTtsBlock, setActiveTtsBlock] = useState<number | null>(null);
  const contentRootRef = useRef<HTMLElement | null>(null);
  const ttsActiveRef = useRef(false);
  const autoAdvanceTtsPendingRef = useRef(false);
  const speakSegmentRef = useRef<
    (segIdx: number, segmentsList?: SpeakableSegment[]) => void
  >(() => {});

  const palette = READER_THEMES[settings.theme];
  const fontCss = READER_FONTS[settings.fontFamily].cssValue;

  const computeOverallPercentage = useCallback(
    (b: BookMeta, chIdx: number, inChapterRatio: number): number => {
      if (b.totalWords <= 0 || b.chapters.length === 0) {
        return Math.round(((chIdx + inChapterRatio) / Math.max(1, b.chapterCount)) * 100);
      }
      let wordsBefore = 0;
      for (let i = 0; i < chIdx && i < b.chapters.length; i++) {
        wordsBefore += b.chapters[i].wordCount;
      }
      const currWords = b.chapters[chIdx]?.wordCount ?? 0;
      const readWords = wordsBefore + currWords * Math.min(1, Math.max(0, inChapterRatio));
      return Math.min(100, Math.max(0, (readWords / b.totalWords) * 100));
    },
    []
  );

  // Initial load: book metadata, assets, bookmarks, settings, saved progress
  useEffect(() => {
    let mounted = true;
    const createdUrls: string[] = [];

    const init = async () => {
      try {
        const [loadedBook, loadedSettings, loadedProgress, loadedBookmarks, loadedAssets] =
          await Promise.all([
            getBook(bookId),
            getReaderSettings(),
            getProgress(bookId),
            getBookmarksForBook(bookId),
            getAssetsForBook(bookId),
          ]);

        if (!mounted) return;
        if (!loadedBook) {
          setError("Không tìm thấy cuốn truyện này trong tủ sách trình duyệt.");
          setLoading(false);
          return;
        }

        const urlMap = new Map<string, string>();
        for (const asset of loadedAssets) {
          const objUrl = URL.createObjectURL(asset.blob);
          createdUrls.push(objUrl);
          urlMap.set(asset.path, objUrl);
          urlMap.set(asset.path.toLowerCase(), objUrl);
        }

        const paramCh = searchParams.get("chapter");
        const startChapter =
          paramCh !== null && !Number.isNaN(Number(paramCh))
            ? Math.min(
                loadedBook.chapterCount - 1,
                Math.max(0, Number(paramCh))
              )
            : loadedProgress?.chapterIndex ?? 0;

        // Update book status to reading & lastReadAt
        const statusPatch: Partial<BookMeta> = {
          lastReadAt: Date.now(),
        };
        if (loadedBook.readingStatus === "unread") {
          statusPatch.readingStatus = "reading";
        }
        const updatedBook = await updateBookMeta(bookId, statusPatch);
        if (!mounted) return;
        const activeBook = updatedBook ?? loadedBook;

        setBook(activeBook);
        setSettings(loadedSettings);
        setBookmarks(loadedBookmarks);
        setAssetUrlMap(urlMap);
        setChapterIndex(startChapter);

        if (paramCh === null && loadedProgress) {
          setRestoreScrollRatio(loadedProgress.scrollRatio);
          setInitialPageIndex(loadedProgress.pageIndex);
          latestRatioRef.current = loadedProgress.scrollRatio;
          latestPageRef.current = {
            page: loadedProgress.pageIndex,
            total: loadedProgress.totalPagesInChapter,
          };
          setOverallPercent(loadedProgress.percentage);
          setReadingTimeSeconds(loadedProgress.readingTimeSeconds);
          readingTimeRef.current = loadedProgress.readingTimeSeconds;
        } else {
          setOverallPercent(computeOverallPercentage(activeBook, startChapter, 0));
        }

        setLoading(false);
      } catch (err) {
        console.error(err);
        if (mounted) {
          setError("Đã xảy ra lỗi khi mở truyện từ IndexedDB.");
          setLoading(false);
        }
      }
    };

    init();

    return () => {
      mounted = false;
      createdUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [bookId, searchParams, computeOverallPercentage]);

  // Load current chapter content whenever chapterIndex changes
  useEffect(() => {
    if (!book) return;
    let active = true;

    getChapter(book.id, chapterIndex).then((ch) => {
      if (!active) return;
      setChapter(ch);
    });

    return () => {
      active = false;
    };
  }, [book, chapterIndex]);

  // Track active reading time every 5 seconds while page is visible
  useEffect(() => {
    if (!book) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        readingTimeRef.current += 5;
        setReadingTimeSeconds(readingTimeRef.current);
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [book]);

  const persistProgress = useCallback(
    async (
      chIdx: number,
      scrollRatio: number,
      pageIdx: number,
      totalPages: number
    ) => {
      if (!book) return;
      const inChapterRatio =
        settings.readingMode === "paginated"
          ? totalPages > 1
            ? pageIdx / (totalPages - 1)
            : 0
          : scrollRatio;
      const pct = computeOverallPercentage(book, chIdx, inChapterRatio);
      setOverallPercent(pct);

      const prog: ReadingProgress = {
        bookId: book.id,
        chapterIndex: chIdx,
        scrollRatio,
        pageIndex: pageIdx,
        totalPagesInChapter: totalPages,
        percentage: pct,
        updatedAt: Date.now(),
        readingTimeSeconds: readingTimeRef.current,
      };
      await saveProgress(prog);
    },
    [book, settings.readingMode, computeOverallPercentage]
  );

  // Save progress periodically, on page hide, and on unmount (without racing chapter changes)
  useEffect(() => {
    if (!book) return;
    const flushSave = () => {
      persistProgress(
        chapterIndexRef.current,
        latestRatioRef.current,
        latestPageRef.current.page,
        latestPageRef.current.total
      );
    };
    const saveTimer = window.setInterval(flushSave, 8000);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flushSave();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("beforeunload", flushSave);
    return () => {
      window.clearInterval(saveTimer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("beforeunload", flushSave);
      flushSave();
    };
  }, [book, persistProgress]);

  const handleSettingsChange = useCallback(
    (patch: Partial<ReaderSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        saveReaderSettings(next);
        return next;
      });
    },
    []
  );

  const stopTts = useCallback(() => {
    ttsActiveRef.current = false;
    autoAdvanceTtsPendingRef.current = false;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setTtsPlaying(false);
    setTtsPaused(false);
    setActiveTtsBlock(null);
  }, []);

  const navigateToChapter = useCallback(
    (
      nextIdx: number,
      opts?: {
        fragment?: string;
        paragraphIndex?: number | null;
        atLastPage?: boolean;
        keepTts?: boolean;
      }
    ) => {
      if (!book) return;
      const clamped = Math.min(book.chapterCount - 1, Math.max(0, nextIdx));
      if (!opts?.keepTts) {
        stopTts();
      }
      setRestoreScrollRatio(null);
      setInitialPageIndex(0);
      setStartAtLastPage(Boolean(opts?.atLastPage));
      setTargetFragment(opts?.fragment);
      setTargetParagraphIndex(opts?.paragraphIndex ?? null);
      latestRatioRef.current = 0;
      latestPageRef.current = { page: 0, total: 1 };
      setChapterIndex(clamped);
      persistProgress(clamped, 0, 0, 1);
    },
    [book, persistProgress, stopTts]
  );

  // Speak a specific TTS segment index
  const speakSegmentAt = useCallback(
    (segIdx: number, segmentsList?: SpeakableSegment[]) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      const list = segmentsList ?? ttsSegments;
      if (segIdx < 0 || segIdx >= list.length) {
        // Finished chapter
        if (
          settings.autoNextChapter &&
          book &&
          chapterIndex < book.chapterCount - 1
        ) {
          autoAdvanceTtsPendingRef.current = true;
          navigateToChapter(chapterIndex + 1, { keepTts: true });
        } else {
          stopTts();
        }
        return;
      }

      window.speechSynthesis.cancel();
      ttsActiveRef.current = true;
      setTtsPlaying(true);
      setTtsPaused(false);
      setTtsSegmentIdx(segIdx);
      setActiveTtsBlock(list[segIdx].blockIndex);

      const utter = new SpeechSynthesisUtterance(list[segIdx].text);
      utter.rate = settings.ttsRate;
      const voices = window.speechSynthesis.getVoices();
      const chosenVoice = settings.ttsVoiceUri
        ? voices.find((v) => v.voiceURI === settings.ttsVoiceUri)
        : voices.find((v) => v.lang.toLowerCase().startsWith("vi")) ?? voices[0];
      if (chosenVoice) {
        utter.voice = chosenVoice;
        utter.lang = chosenVoice.lang;
      } else {
        utter.lang = book?.language || "vi-VN";
      }

      utter.onend = () => {
        if (!ttsActiveRef.current) return;
        speakSegmentRef.current(segIdx + 1, list);
      };
      utter.onerror = (ev) => {
        if (ev.error === "interrupted" || ev.error === "canceled") return;
        if (ttsActiveRef.current) {
          speakSegmentRef.current(segIdx + 1, list);
        }
      };

      window.speechSynthesis.speak(utter);
    },
    [
      ttsSegments,
      settings.autoNextChapter,
      settings.ttsRate,
      settings.ttsVoiceUri,
      book,
      chapterIndex,
      navigateToChapter,
      stopTts,
    ]
  );

  useEffect(() => {
    speakSegmentRef.current = speakSegmentAt;
  }, [speakSegmentAt]);

  // Stop TTS on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleContentReady = useCallback(
    (contentRoot: HTMLElement) => {
      contentRootRef.current = contentRoot;
      const segments = extractSpeakableSegmentsFromRoot(contentRoot);
      setTtsSegments(segments);
      if (autoAdvanceTtsPendingRef.current && segments.length > 0) {
        autoAdvanceTtsPendingRef.current = false;
        setTimeout(() => {
          speakSegmentAt(0, segments);
        }, 120);
      }
    },
    [speakSegmentAt]
  );

  const handleTtsPlay = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      if (ttsPaused && window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
        setTtsPaused(false);
        setTtsPlaying(true);
        return;
      }
    }
    const startIdx =
      ttsSegmentIdx < ttsSegments.length
        ? ttsSegmentIdx
        : Math.max(
            0,
            ttsSegments.findIndex((s) => s.blockIndex >= visibleBlockIndex)
          );
    speakSegmentAt(startIdx);
  };

  const handleTtsPause = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.pause();
      setTtsPaused(true);
    }
  };

  const handleInternalLinkClick = useCallback(
    (hrefWithFrag: string) => {
      if (!book) return;
      const hashIdx = hrefWithFrag.indexOf("#");
      const targetPath =
        hashIdx >= 0 ? hrefWithFrag.slice(0, hashIdx) : hrefWithFrag;
      const frag = hashIdx >= 0 ? hrefWithFrag.slice(hashIdx + 1) : undefined;

      const found =
        book.chapters.find((c) => c.href === targetPath) ??
        book.chapters.find(
          (c) => c.href.toLowerCase() === targetPath.toLowerCase()
        );
      if (found) {
        navigateToChapter(found.index, { fragment: frag });
      }
    },
    [book, navigateToChapter]
  );

  const handleOpenBookmarkCurrent = () => {
    const contentEl = contentRootRef.current;
    let excerpt = "";
    if (contentEl) {
      const targetBlock =
        contentEl.querySelector<HTMLElement>(
          `[data-block-idx="${visibleBlockIndex}"]`
        ) ?? contentEl.querySelector<HTMLElement>("[data-block-idx]");
      excerpt = (targetBlock?.textContent ?? "").replace(/\s+/g, " ").trim();
    }
    setBookmarkModalState({
      open: true,
      paragraphIndex: visibleBlockIndex,
      excerpt,
    });
  };

  const handleSaveBookmark = async (note: string, color: BookmarkColor) => {
    if (!book || !chapter) return;
    const item: BookmarkItem = {
      id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      bookId: book.id,
      chapterIndex: chapter.chapterIndex,
      chapterTitle: chapter.title,
      paragraphIndex: bookmarkModalState.paragraphIndex,
      excerpt: bookmarkModalState.excerpt.slice(0, 260),
      note,
      color,
      createdAt: Date.now(),
    };
    await saveBookmark(item);
    setBookmarks((prev) => [...prev, item]);
  };

  const handleDeleteBookmark = async (id: string) => {
    await deleteBookmark(id);
    setBookmarks((prev) => prev.filter((b) => b.id !== id));
  };

  const handleExitReader = useCallback(async () => {
    stopTts();
    try {
      await Promise.race([
        persistProgress(
          chapterIndexRef.current,
          latestRatioRef.current,
          latestPageRef.current.page,
          latestPageRef.current.total
        ),
        new Promise((resolve) => setTimeout(resolve, 250)),
      ]);
    } catch {
      // ignore save errors so exiting always works
    }
    router.push("/");
    window.setTimeout(() => {
      if (window.location.pathname !== "/") {
        window.location.href = new URL("/", window.location.origin).toString();
      }
    }, 450);
  }, [persistProgress, router, stopTts]);

  const handleMarkCompleted = async () => {
    if (!book) return;
    const updated = await updateBookMeta(book.id, {
      readingStatus: "completed",
      lastReadAt: Date.now(),
    });
    if (updated) setBook(updated);
    persistProgress(chapterIndex, 1, paginatedInfo.total - 1, paginatedInfo.total);
  };

  // Global keyboard shortcuts inside Reader
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.key === "Escape") {
        setTocOpen(false);
        setSearchOpen(false);
        setSettingsOpen(false);
      } else if (e.key === "[") {
        if (book && chapterIndex > 0) navigateToChapter(chapterIndex - 1);
      } else if (e.key === "]") {
        if (book && chapterIndex < book.chapterCount - 1) {
          navigateToChapter(chapterIndex + 1);
        }
      } else if (
        settings.readingMode === "vertical" &&
        e.key === "ArrowLeft" &&
        book &&
        chapterIndex > 0
      ) {
        navigateToChapter(chapterIndex - 1);
      } else if (
        settings.readingMode === "vertical" &&
        e.key === "ArrowRight" &&
        book &&
        chapterIndex < book.chapterCount - 1
      ) {
        navigateToChapter(chapterIndex + 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [book, chapterIndex, settings.readingMode, navigateToChapter]);

  const bookmarkedParagraphsInCurrentChapter = useMemo(() => {
    const set = new Set<number>();
    bookmarks.forEach((bm) => {
      if (bm.chapterIndex === chapterIndex) {
        set.add(bm.paragraphIndex);
      }
    });
    return set;
  }, [bookmarks, chapterIndex]);

  const processedHtml = useMemo(() => {
    if (!chapter) return "";
    return settings.cleanConverterText
      ? applyConverterCleanup(chapter.html)
      : chapter.html;
  }, [chapter, settings.cleanConverterText]);

  const handleScrollProgress = useCallback(
    (ratio: number, blockIdx: number) => {
      latestRatioRef.current = ratio;
      setVisibleBlockIndex(blockIdx);
      if (book) {
        setOverallPercent(computeOverallPercentage(book, chapterIndex, ratio));
      }
    },
    [book, chapterIndex, computeOverallPercentage]
  );

  const handlePageProgress = useCallback(
    (page: number, total: number, blockIdx: number) => {
      latestPageRef.current = { page, total };
      setPaginatedInfo({ page, total });
      setVisibleBlockIndex(blockIdx);
      if (book) {
        const ratio = total > 1 ? page / (total - 1) : 0;
        setOverallPercent(computeOverallPercentage(book, chapterIndex, ratio));
      }
    },
    [book, chapterIndex, computeOverallPercentage]
  );

  if (loading) {
    return (
      <div
        className="flex h-screen flex-col items-center justify-center gap-3"
        style={{ backgroundColor: palette.bg, color: palette.text }}
      >
        <div
          className="h-8 w-8 animate-spin rounded-full border-2 border-t-transparent"
          style={{ borderColor: palette.accent, borderTopColor: "transparent" }}
        />
        <p className="font-lora text-sm opacity-75">Đang mở trang sách...</p>
      </div>
    );
  }

  if (error || !book) {
    return (
      <div
        className="flex h-screen flex-col items-center justify-center p-6 text-center"
        style={{ backgroundColor: palette.bg, color: palette.text }}
      >
        <h1 className="font-lora text-xl font-bold">Không mở được truyện</h1>
        <p className="mt-2 max-w-md text-sm opacity-75">
          {error ?? "Không tìm thấy dữ liệu truyện trong trình duyệt."}
        </p>
        <Link
          href="/"
          className="mt-6 rounded-xl px-5 py-2.5 text-xs font-semibold text-white"
          style={{ backgroundColor: palette.accent }}
        >
          ← Quay lại Tủ Truyện
        </Link>
      </div>
    );
  }

  const prevSummary = chapterIndex > 0 ? book.chapters[chapterIndex - 1] : undefined;
  const nextSummary =
    chapterIndex < book.chapterCount - 1
      ? book.chapters[chapterIndex + 1]
      : undefined;

  return (
    <div
      className="relative flex h-screen w-full flex-col overflow-hidden transition-colors duration-200"
      style={{ backgroundColor: palette.bg, color: palette.text }}
    >
      {/* Always-visible 2px top progress hairline */}
      <div className="pointer-events-none fixed top-0 right-0 left-0 z-40 h-[2.5px] bg-black/10">
        <div
          className="h-full transition-all duration-300"
          style={{
            width: `${Math.min(100, Math.max(0, overallPercent))}%`,
            backgroundColor: palette.accent,
          }}
        />
      </div>

      {/* Floating Top Bar */}
      <header
        className={`fixed top-0 right-0 left-0 z-30 border-b backdrop-blur-md transition-transform duration-200 ${
          barsVisible ? "translate-y-0" : "-translate-y-full"
        }`}
        style={{
          backgroundColor: `${palette.surface}EE`,
          borderColor: palette.border,
        }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleExitReader}
              title="Thoát về Tủ Truyện"
              aria-label="Thoát về Tủ Truyện"
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium transition hover:bg-black/5 dark:hover:bg-white/10"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Thoát</span>
            </button>
            <button
              type="button"
              onClick={() => setTocOpen(true)}
              title="Mục lục & Đánh dấu"
              className="rounded-xl p-2 transition hover:opacity-75"
            >
              <ListTree className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="truncate font-lora text-sm font-bold">
                {book.title}
              </div>
              <div className="truncate text-[11px] opacity-65">
                {chapter?.title ?? `Chương ${chapterIndex + 1}`}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={() =>
                handleSettingsChange({
                  readingMode:
                    settings.readingMode === "vertical"
                      ? "paginated"
                      : "vertical",
                })
              }
              title={
                settings.readingMode === "vertical"
                  ? "Đang ở chế độ Cuộn dọc · Bấm đổi sang Lật trang"
                  : "Đang ở chế độ Lật trang · Bấm đổi sang Cuộn dọc"
              }
              className="inline-flex items-center gap-1.5 rounded-xl border px-2 py-1.5 text-[11px] font-medium sm:px-2.5"
              style={{
                borderColor: palette.border,
                backgroundColor: palette.bg,
              }}
            >
              {settings.readingMode === "vertical" ? (
                <>
                  <ScrollText className="h-3.5 w-3.5" style={{ color: palette.accent }} />
                  <span className="hidden sm:inline">Cuộn dọc</span>
                </>
              ) : (
                <>
                  <BookOpen className="h-3.5 w-3.5" style={{ color: palette.accent }} />
                  <span className="hidden sm:inline">Lật trang</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              title="Tìm kiếm trong truyện"
              className="rounded-xl p-2 transition hover:opacity-75"
            >
              <Search className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={handleOpenBookmarkCurrent}
              title="Đánh dấu vị trí đang đọc"
              className="rounded-xl p-2 transition hover:opacity-75"
            >
              <Bookmark
                className="h-4 w-4"
                fill={
                  bookmarkedParagraphsInCurrentChapter.size > 0
                    ? palette.accent
                    : "none"
                }
                style={{
                  color:
                    bookmarkedParagraphsInCurrentChapter.size > 0
                      ? palette.accent
                      : "currentColor",
                }}
              />
            </button>

            <button
              type="button"
              onClick={() => setTtsOpen((v) => !v)}
              title="Nghe đọc giọng nói (TTS)"
              className="rounded-xl p-2 transition hover:opacity-75"
              style={{
                color: ttsOpen || ttsPlaying ? palette.accent : "currentColor",
                backgroundColor:
                  ttsOpen || ttsPlaying ? palette.accentSoft : "transparent",
              }}
            >
              <Volume2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="Cài đặt phông chữ, màu nền"
              className="rounded-xl p-2 transition hover:opacity-75"
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Reading Viewport */}
      <main className="h-full w-full flex-1 overflow-hidden">
        {chapter ? (
          settings.readingMode === "vertical" ? (
            <VerticalChapterView
              chapterIndex={chapterIndex}
              chapterTitle={chapter.title}
              chapterWordCount={chapter.wordCount}
              totalChapters={book.chapterCount}
              prevChapter={prevSummary}
              nextChapter={nextSummary}
              html={processedHtml}
              assetUrlMap={assetUrlMap}
              bookmarkedParagraphs={bookmarkedParagraphsInCurrentChapter}
              activeTtsBlockIndex={activeTtsBlock}
              restoreScrollRatio={restoreScrollRatio}
              targetFragment={targetFragment}
              targetParagraphIndex={targetParagraphIndex}
              palette={palette}
              fontFamilyCss={fontCss}
              fontSize={settings.fontSize}
              lineHeight={settings.lineHeight}
              paragraphSpacing={settings.paragraphSpacing}
              maxWidth={settings.maxWidth}
              textAlign={settings.textAlign}
              indentFirstLine={settings.indentFirstLine}
              isCompleted={book.readingStatus === "completed"}
              onScrollProgress={handleScrollProgress}
              onToggleBars={() => setBarsVisible((v) => !v)}
              onPrevChapter={() =>
                prevSummary && navigateToChapter(chapterIndex - 1)
              }
              onNextChapter={() =>
                nextSummary && navigateToChapter(chapterIndex + 1)
              }
              onMarkCompleted={handleMarkCompleted}
              onInternalLinkClick={handleInternalLinkClick}
              onOpenBlockAction={(paragraphIndex, excerpt) =>
                setBookmarkModalState({
                  open: true,
                  paragraphIndex,
                  excerpt,
                })
              }
              onContentReady={handleContentReady}
            />
          ) : (
            <PaginatedBookView
              chapterIndex={chapterIndex}
              chapterTitle={chapter.title}
              totalChapters={book.chapterCount}
              html={processedHtml}
              assetUrlMap={assetUrlMap}
              bookmarkedParagraphs={bookmarkedParagraphsInCurrentChapter}
              activeTtsBlockIndex={activeTtsBlock}
              initialPageIndex={initialPageIndex}
              startAtLastPage={startAtLastPage}
              targetFragment={targetFragment}
              targetParagraphIndex={targetParagraphIndex}
              palette={palette}
              fontFamilyCss={fontCss}
              fontSize={settings.fontSize}
              lineHeight={settings.lineHeight}
              paragraphSpacing={settings.paragraphSpacing}
              maxWidth={settings.maxWidth}
              textAlign={settings.textAlign}
              indentFirstLine={settings.indentFirstLine}
              onPageProgress={handlePageProgress}
              onToggleBars={() => setBarsVisible((v) => !v)}
              onPrevChapterEnd={() =>
                prevSummary &&
                navigateToChapter(chapterIndex - 1, { atLastPage: true })
              }
              onNextChapter={() =>
                nextSummary && navigateToChapter(chapterIndex + 1)
              }
              onInternalLinkClick={handleInternalLinkClick}
              onOpenBlockAction={(paragraphIndex, excerpt) =>
                setBookmarkModalState({
                  open: true,
                  paragraphIndex,
                  excerpt,
                })
              }
              onContentReady={handleContentReady}
            />
          )
        ) : (
          <div className="flex h-full items-center justify-center text-sm opacity-60">
            Đang tải nội dung chương...
          </div>
        )}
      </main>

      {/* Floating Bottom Bar */}
      <footer
        className={`fixed right-0 bottom-0 left-0 z-30 border-t backdrop-blur-md transition-transform duration-200 ${
          barsVisible ? "translate-y-0" : "translate-y-full"
        }`}
        style={{
          backgroundColor: `${palette.surface}EE`,
          borderColor: palette.border,
        }}
      >
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-2.5 text-xs">
          <button
            type="button"
            disabled={chapterIndex <= 0}
            onClick={() => navigateToChapter(chapterIndex - 1)}
            className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 font-medium transition disabled:opacity-35"
            style={{ borderColor: palette.border, backgroundColor: palette.bg }}
          >
            <ChevronLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Trước</span>
          </button>

          <div className="flex flex-1 items-center gap-3">
            <input
              type="range"
              min={0}
              max={Math.max(0, book.chapterCount - 1)}
              value={chapterIndex}
              onChange={(e) => navigateToChapter(Number(e.target.value))}
              className="w-full accent-amber-600"
              title="Kéo để nhảy nhanh tới chương"
            />
            <span className="shrink-0 font-mono text-[11px] font-semibold">
              {chapterIndex + 1}/{book.chapterCount} ({Math.round(overallPercent)}%)
            </span>
          </div>

          <button
            type="button"
            disabled={chapterIndex >= book.chapterCount - 1}
            onClick={() => navigateToChapter(chapterIndex + 1)}
            className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 font-medium transition disabled:opacity-35"
            style={{ borderColor: palette.border, backgroundColor: palette.bg }}
          >
            <span className="hidden sm:inline">Sau</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </footer>

      {/* TTS Controller */}
      <TtsBar
        open={ttsOpen}
        isPlaying={ttsPlaying}
        isPaused={ttsPaused}
        segments={ttsSegments}
        currentSegmentIndex={ttsSegmentIdx}
        rate={settings.ttsRate}
        voiceUri={settings.ttsVoiceUri}
        palette={palette}
        onPlay={handleTtsPlay}
        onPause={handleTtsPause}
        onStop={stopTts}
        onPrev={() => speakSegmentAt(Math.max(0, ttsSegmentIdx - 1))}
        onNext={() => speakSegmentAt(ttsSegmentIdx + 1)}
        onRateChange={(r) => {
          handleSettingsChange({ ttsRate: r });
          if (ttsPlaying && !ttsPaused) {
            setTimeout(() => speakSegmentAt(ttsSegmentIdx), 50);
          }
        }}
        onVoiceChange={(uri) => {
          handleSettingsChange({ ttsVoiceUri: uri });
        }}
        onClose={() => {
          stopTts();
          setTtsOpen(false);
        }}
      />

      {/* Drawers & Modals */}
      <TocDrawer
        open={tocOpen}
        book={book}
        currentChapterIndex={chapterIndex}
        bookmarks={bookmarks}
        readingTimeSeconds={readingTimeSeconds}
        overallPercent={overallPercent}
        palette={palette}
        onSelectChapter={(idx, frag) =>
          navigateToChapter(idx, { fragment: frag })
        }
        onJumpToBookmark={(bm) =>
          navigateToChapter(bm.chapterIndex, {
            paragraphIndex: bm.paragraphIndex,
          })
        }
        onDeleteBookmark={handleDeleteBookmark}
        onClose={() => setTocOpen(false)}
      />

      <SearchDrawer
        open={searchOpen}
        bookId={book.id}
        palette={palette}
        onJumpToChapter={(idx) => navigateToChapter(idx)}
        onClose={() => setSearchOpen(false)}
      />

      <SettingsPanel
        open={settingsOpen}
        settings={settings}
        palette={palette}
        onChange={handleSettingsChange}
        onClose={() => setSettingsOpen(false)}
      />

      <BookmarkModal
        open={bookmarkModalState.open}
        chapterTitle={chapter?.title ?? `Chương ${chapterIndex + 1}`}
        paragraphIndex={bookmarkModalState.paragraphIndex}
        excerpt={bookmarkModalState.excerpt}
        palette={palette}
        onSave={handleSaveBookmark}
        onStartTtsHere={() => {
          setTtsOpen(true);
          const idx = ttsSegments.findIndex(
            (s) => s.blockIndex >= bookmarkModalState.paragraphIndex
          );
          speakSegmentAt(idx >= 0 ? idx : 0);
        }}
        onClose={() =>
          setBookmarkModalState((prev) => ({ ...prev, open: false }))
        }
      />
    </div>
  );
}
