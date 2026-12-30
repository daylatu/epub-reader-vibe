"use client";

import { useMemo, useState } from "react";
import {
  Bookmark,
  BookOpen,
  Info,
  ListTree,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { BookMeta, BookmarkItem, TocItem } from "@/types/epub";
import { BOOKMARK_COLORS, type ThemePalette } from "@/lib/constants";
import {
  estimateReadingMinutes,
  formatNumber,
  formatReadingDuration,
  formatRelativeTime,
} from "@/lib/text-utils";

interface TocDrawerProps {
  open: boolean;
  book: BookMeta;
  currentChapterIndex: number;
  bookmarks: BookmarkItem[];
  readingTimeSeconds: number;
  overallPercent: number;
  palette: ThemePalette;
  onSelectChapter: (chapterIndex: number, fragment?: string) => void;
  onJumpToBookmark: (bm: BookmarkItem) => void;
  onDeleteBookmark: (id: string) => void;
  onClose: () => void;
}

export function TocDrawer({
  open,
  book,
  currentChapterIndex,
  bookmarks,
  readingTimeSeconds,
  overallPercent,
  palette,
  onSelectChapter,
  onJumpToBookmark,
  onDeleteBookmark,
  onClose,
}: TocDrawerProps) {
  const [tab, setTab] = useState<"toc" | "bookmarks" | "info">("toc");
  const [filter, setFilter] = useState("");

  const flatMatches = useMemo(() => {
    const q = filter.trim().toLocaleLowerCase("vi");
    if (!q) return null;
    return book.chapters.filter((ch) =>
      ch.title.toLocaleLowerCase("vi").includes(q)
    );
  }, [book.chapters, filter]);

  if (!open) return null;

  const renderTocItems = (items: TocItem[], depth = 0) =>
    items.map((item) => {
      const isActive = item.chapterIndex === currentChapterIndex;
      return (
        <div key={item.id}>
          <button
            type="button"
            onClick={() => {
              onSelectChapter(item.chapterIndex, item.fragment);
              onClose();
            }}
            className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition"
            style={{
              paddingLeft: `${12 + depth * 14}px`,
              backgroundColor: isActive ? palette.accentSoft : "transparent",
              color: isActive ? palette.accent : palette.text,
              fontWeight: isActive ? 600 : 400,
            }}
          >
            <span className="line-clamp-2 pr-2">{item.label}</span>
            <span className="shrink-0 text-[10px] opacity-55">
              #{item.chapterIndex + 1}
            </span>
          </button>
          {item.children.length > 0 && renderTocItems(item.children, depth + 1)}
        </div>
      );
    });

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/35" onClick={onClose} />
      <aside
        className="fixed top-0 left-0 z-50 flex h-full w-full max-w-sm flex-col border-r shadow-2xl"
        style={{
          backgroundColor: palette.surface,
          color: palette.text,
          borderColor: palette.border,
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between border-b px-4 py-3.5"
          style={{ borderColor: palette.border }}
        >
          <div className="min-w-0 flex-1 pr-2">
            <h2 className="truncate font-lora text-base font-bold">
              {book.title}
            </h2>
            <p className="truncate text-xs opacity-65">{book.author}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 opacity-70 transition hover:opacity-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div
          className="grid grid-cols-3 border-b p-1.5 text-xs font-medium"
          style={{ borderColor: palette.border }}
        >
          <button
            type="button"
            onClick={() => setTab("toc")}
            className="flex items-center justify-center gap-1.5 rounded-lg py-2 transition"
            style={{
              backgroundColor: tab === "toc" ? palette.accentSoft : "transparent",
              color: tab === "toc" ? palette.accent : palette.textMuted,
            }}
          >
            <ListTree className="h-3.5 w-3.5" />
            Mục lục
          </button>
          <button
            type="button"
            onClick={() => setTab("bookmarks")}
            className="flex items-center justify-center gap-1.5 rounded-lg py-2 transition"
            style={{
              backgroundColor:
                tab === "bookmarks" ? palette.accentSoft : "transparent",
              color: tab === "bookmarks" ? palette.accent : palette.textMuted,
            }}
          >
            <Bookmark className="h-3.5 w-3.5" />
            Đánh dấu ({bookmarks.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("info")}
            className="flex items-center justify-center gap-1.5 rounded-lg py-2 transition"
            style={{
              backgroundColor: tab === "info" ? palette.accentSoft : "transparent",
              color: tab === "info" ? palette.accent : palette.textMuted,
            }}
          >
            <Info className="h-3.5 w-3.5" />
            Thông tin
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3">
          {tab === "toc" && (
            <div className="space-y-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 opacity-50" />
                <input
                  type="text"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  placeholder="Lọc nhanh tên chương..."
                  className="w-full rounded-xl border py-2 pr-3 pl-8 text-xs outline-none"
                  style={{
                    backgroundColor: palette.bg,
                    borderColor: palette.border,
                    color: palette.text,
                  }}
                />
              </div>

              <div className="space-y-0.5">
                {flatMatches ? (
                  flatMatches.length === 0 ? (
                    <p className="py-8 text-center text-xs opacity-60">
                      Không thấy chương nào khớp từ khóa.
                    </p>
                  ) : (
                    flatMatches.map((ch) => {
                      const isActive = ch.index === currentChapterIndex;
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => {
                            onSelectChapter(ch.index);
                            onClose();
                          }}
                          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition"
                          style={{
                            backgroundColor: isActive
                              ? palette.accentSoft
                              : "transparent",
                            color: isActive ? palette.accent : palette.text,
                            fontWeight: isActive ? 600 : 400,
                          }}
                        >
                          <span className="line-clamp-2 pr-2">{ch.title}</span>
                          <span className="shrink-0 text-[10px] opacity-55">
                            #{ch.index + 1}
                          </span>
                        </button>
                      );
                    })
                  )
                ) : (
                  renderTocItems(book.toc)
                )}
              </div>
            </div>
          )}

          {tab === "bookmarks" && (
            <div className="space-y-2.5">
              {bookmarks.length === 0 ? (
                <div className="py-12 text-center text-xs opacity-65">
                  <Bookmark className="mx-auto mb-2 h-8 w-8 opacity-40" />
                  <p>Chưa có đánh dấu hay ghi chú nào.</p>
                  <p className="mt-1 opacity-75">
                    Nhấp đúp vào đoạn văn hoặc bấm biểu tượng đánh dấu ở thanh trên để lưu.
                  </p>
                </div>
              ) : (
                bookmarks.map((bm) => {
                  const colorInfo = BOOKMARK_COLORS[bm.color];
                  return (
                    <div
                      key={bm.id}
                      className="rounded-2xl border p-3 text-xs transition"
                      style={{
                        borderColor: palette.border,
                        backgroundColor: palette.bg,
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onJumpToBookmark(bm);
                            onClose();
                          }}
                          className="flex flex-1 items-center gap-2 text-left font-semibold hover:underline"
                          style={{ color: palette.accent }}
                        >
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: colorInfo.dot }}
                          />
                          <span className="line-clamp-1">{bm.chapterTitle}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteBookmark(bm.id)}
                          className="rounded p-1 opacity-55 transition hover:text-rose-500 hover:opacity-100"
                          title="Xóa đánh dấu"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {bm.excerpt && (
                        <p className="mt-1.5 line-clamp-3 border-l-2 pl-2 text-[11px] italic opacity-80"
                           style={{ borderColor: colorInfo.dot }}>
                          “{bm.excerpt}”
                        </p>
                      )}

                      {bm.note && (
                        <p className="mt-1.5 rounded-lg px-2 py-1 text-[11px]"
                           style={{ backgroundColor: palette.surfaceMuted }}>
                          {bm.note}
                        </p>
                      )}

                      <div className="mt-2 text-[10px] opacity-50">
                        {formatRelativeTime(bm.createdAt)}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === "info" && (
            <div className="space-y-4 p-1 text-xs">
              {book.coverDataUrl && (
                <div className="mx-auto h-48 w-32 overflow-hidden rounded-xl shadow-md">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={book.coverDataUrl}
                    alt={book.title}
                    className="h-full w-full object-cover"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div
                  className="rounded-xl border p-2.5"
                  style={{ borderColor: palette.border, backgroundColor: palette.bg }}
                >
                  <div className="opacity-60">Tổng số chương</div>
                  <div className="mt-0.5 text-sm font-bold">{book.chapterCount}</div>
                </div>
                <div
                  className="rounded-xl border p-2.5"
                  style={{ borderColor: palette.border, backgroundColor: palette.bg }}
                >
                  <div className="opacity-60">Tiến độ đọc</div>
                  <div className="mt-0.5 text-sm font-bold">
                    {Math.round(overallPercent)}%
                  </div>
                </div>
                <div
                  className="rounded-xl border p-2.5"
                  style={{ borderColor: palette.border, backgroundColor: palette.bg }}
                >
                  <div className="opacity-60">Tổng số chữ</div>
                  <div className="mt-0.5 text-sm font-bold">
                    {formatNumber(book.totalWords)}
                  </div>
                </div>
                <div
                  className="rounded-xl border p-2.5"
                  style={{ borderColor: palette.border, backgroundColor: palette.bg }}
                >
                  <div className="opacity-60">Thời gian đã đọc</div>
                  <div className="mt-0.5 text-sm font-bold">
                    {formatReadingDuration(readingTimeSeconds)}
                  </div>
                </div>
              </div>

              <div
                className="rounded-xl border p-3 space-y-1.5"
                style={{ borderColor: palette.border, backgroundColor: palette.bg }}
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  <BookOpen className="h-3.5 w-3.5" style={{ color: palette.accent }} />
                  Ước tính đọc toàn bộ: ~{formatNumber(estimateReadingMinutes(book.totalWords))} phút
                </div>
                {book.publisher && (
                  <p className="opacity-75">Nhà xuất bản / Nguồn: {book.publisher}</p>
                )}
                <p className="opacity-75">Tệp nguồn: {book.fileName}</p>
              </div>

              {book.description && (
                <div
                  className="rounded-xl border p-3 leading-relaxed opacity-85"
                  style={{ borderColor: palette.border, backgroundColor: palette.bg }}
                >
                  {book.description}
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
