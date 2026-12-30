"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Download,
  Heart,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import type { BookMeta, ReadingProgress, ReadingStatus } from "@/types/epub";
import { STATUS_LABELS, SUGGESTED_TAGS } from "@/lib/constants";
import {
  estimateReadingMinutes,
  formatFileSize,
  formatNumber,
  formatReadingDuration,
} from "@/lib/text-utils";
import { getEpubFile } from "@/lib/db";

interface BookDetailModalProps {
  book: BookMeta;
  progress?: ReadingProgress;
  isDark: boolean;
  onClose: () => void;
  onSaveMeta: (bookId: string, patch: Partial<BookMeta>) => Promise<void>;
  onDeleteBook: (bookId: string) => Promise<void>;
}

export function BookDetailModal({
  book,
  progress,
  isDark,
  onClose,
  onSaveMeta,
  onDeleteBook,
}: BookDetailModalProps) {
  const [title, setTitle] = useState(book.title);
  const [author, setAuthor] = useState(book.author);
  const [status, setStatus] = useState<ReadingStatus>(book.readingStatus);
  const [isFavorite, setIsFavorite] = useState(book.isFavorite);
  const [tags, setTags] = useState<string[]>(book.tags);
  const [newTag, setNewTag] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const toggleTag = (tag: string) => {
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleAddCustomTag = () => {
    const clean = newTag.trim();
    if (!clean) return;
    if (!tags.includes(clean)) {
      setTags((prev) => [...prev, clean]);
    }
    setNewTag("");
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveMeta(book.id, {
        title: title.trim() || book.title,
        author: author.trim() || "Khuyết danh",
        readingStatus: status,
        isFavorite,
        tags,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadOriginal = async () => {
    const rec = await getEpubFile(book.id);
    if (!rec) return;
    const url = URL.createObjectURL(rec.blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = rec.fileName || `${book.title}.epub`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className={`relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border p-6 shadow-2xl ${
          isDark
            ? "border-stone-800 bg-stone-900 text-stone-100"
            : "border-stone-200 bg-[#FAF7F2] text-stone-900"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className={`absolute top-4 right-4 rounded-full p-2 transition ${
            isDark
              ? "text-stone-400 hover:bg-stone-800 hover:text-stone-100"
              : "text-stone-500 hover:bg-stone-200/70 hover:text-stone-900"
          }`}
        >
          <X className="h-5 w-5" />
        </button>

        {/* Top header with cover */}
        <div className="flex flex-col gap-5 sm:flex-row">
          <div className="mx-auto h-52 w-36 shrink-0 overflow-hidden rounded-xl shadow-md sm:mx-0">
            {book.coverDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={book.coverDataUrl}
                alt={book.title}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-[#3B261D] to-[#1D120C] p-3 text-amber-50">
                <span className="text-[10px] uppercase opacity-70">EPUB</span>
                <span className="line-clamp-4 font-lora text-sm font-bold">
                  {book.title}
                </span>
                <span className="truncate text-[11px] opacity-75">
                  {book.author}
                </span>
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-3">
            <div>
              <label className="text-xs font-medium opacity-70">Tên truyện</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={`mt-1 w-full rounded-xl border px-3 py-2 font-lora text-base font-semibold outline-none focus:border-amber-600 ${
                  isDark
                    ? "border-stone-700 bg-stone-800 text-stone-100"
                    : "border-stone-300 bg-white text-stone-900"
                }`}
              />
            </div>

            <div>
              <label className="text-xs font-medium opacity-70">Tác giả</label>
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                className={`mt-1 w-full rounded-xl border px-3 py-1.5 text-sm outline-none focus:border-amber-600 ${
                  isDark
                    ? "border-stone-700 bg-stone-800 text-stone-100"
                    : "border-stone-300 bg-white text-stone-900"
                }`}
              />
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              <div
                className={`rounded-xl p-2 ${
                  isDark ? "bg-stone-800/70" : "bg-white"
                }`}
              >
                <div className="opacity-65">Số chương</div>
                <div className="mt-0.5 font-semibold">{book.chapterCount}</div>
              </div>
              <div
                className={`rounded-xl p-2 ${
                  isDark ? "bg-stone-800/70" : "bg-white"
                }`}
              >
                <div className="opacity-65">Tổng số chữ</div>
                <div className="mt-0.5 font-semibold">
                  {formatNumber(book.totalWords)}
                </div>
              </div>
              <div
                className={`rounded-xl p-2 ${
                  isDark ? "bg-stone-800/70" : "bg-white"
                }`}
              >
                <div className="opacity-65">Ước tính</div>
                <div className="mt-0.5 font-semibold">
                  ~{formatNumber(estimateReadingMinutes(book.totalWords))} phút
                </div>
              </div>
              <div
                className={`rounded-xl p-2 ${
                  isDark ? "bg-stone-800/70" : "bg-white"
                }`}
              >
                <div className="opacity-65">Dung lượng</div>
                <div className="mt-0.5 font-semibold">
                  {formatFileSize(book.fileSize)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Reading stats & status */}
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(["unread", "reading", "completed"] as ReadingStatus[]).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatus(st)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  status === st
                    ? "bg-amber-600 text-white"
                    : isDark
                    ? "bg-stone-800 text-stone-300 hover:bg-stone-700"
                    : "bg-stone-200/80 text-stone-700 hover:bg-stone-200"
                }`}
              >
                {STATUS_LABELS[st]}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setIsFavorite((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
              isFavorite
                ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                : isDark
                ? "bg-stone-800 text-stone-300"
                : "bg-stone-200/80 text-stone-700"
            }`}
          >
            <Heart
              className="h-3.5 w-3.5"
              fill={isFavorite ? "currentColor" : "none"}
            />
            {isFavorite ? "Đã thích" : "Yêu thích"}
          </button>

          {progress && progress.readingTimeSeconds > 0 && (
            <span className="ml-auto text-xs opacity-70">
              Đã đọc: {formatReadingDuration(progress.readingTimeSeconds)} (
              {Math.round(progress.percentage)}%)
            </span>
          )}
        </div>

        {/* Tags */}
        <div className="mt-5">
          <div className="text-xs font-medium opacity-70">Thể loại / Nhãn</div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {SUGGESTED_TAGS.map((tag) => {
              const active = tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  className={`rounded-full border px-2.5 py-1 text-xs transition ${
                    active
                      ? "border-amber-600 bg-amber-600/15 font-medium text-amber-700 dark:text-amber-300"
                      : isDark
                      ? "border-stone-700 bg-stone-800/70 text-stone-300 hover:border-stone-600"
                      : "border-stone-300 bg-white text-stone-700 hover:border-stone-400"
                  }`}
                >
                  {active ? "✓ " : "+ "}
                  {tag}
                </button>
              );
            })}
            {tags
              .filter((t) => !SUGGESTED_TAGS.includes(t))
              .map((custom) => (
                <button
                  key={custom}
                  type="button"
                  onClick={() => toggleTag(custom)}
                  className="rounded-full border border-amber-600 bg-amber-600/15 px-2.5 py-1 text-xs font-medium text-amber-700 dark:text-amber-300"
                >
                  ✓ {custom} ×
                </button>
              ))}
          </div>

          <div className="mt-2.5 flex gap-2">
            <input
              type="text"
              placeholder="Thêm nhãn riêng (vd: Đọc cuối tuần)..."
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddCustomTag();
                }
              }}
              className={`flex-1 rounded-xl border px-3 py-1.5 text-xs outline-none focus:border-amber-600 ${
                isDark
                  ? "border-stone-700 bg-stone-800 text-stone-100"
                  : "border-stone-300 bg-white text-stone-900"
              }`}
            />
            <button
              type="button"
              onClick={handleAddCustomTag}
              className="inline-flex items-center gap-1 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Thêm
            </button>
          </div>
        </div>

        {/* Description */}
        {book.description && (
          <div className="mt-5">
            <div className="text-xs font-medium opacity-70">Giới thiệu truyện</div>
            <p
              className={`mt-1.5 max-h-36 overflow-y-auto rounded-2xl border p-3 text-sm leading-relaxed ${
                isDark
                  ? "border-stone-800 bg-stone-950/60 text-stone-300"
                  : "border-stone-200 bg-white text-stone-700"
              }`}
            >
              {book.description}
            </p>
          </div>
        )}

        {/* Quick chapter preview */}
        <div className="mt-5">
          <div className="text-xs font-medium opacity-70">
            Mục lục nhanh ({book.chapters.length} chương)
          </div>
          <div
            className={`mt-1.5 max-h-44 overflow-y-auto rounded-2xl border divide-y ${
              isDark
                ? "border-stone-800 divide-stone-800 bg-stone-950/50"
                : "border-stone-200 divide-stone-100 bg-white"
            }`}
          >
            {book.chapters.slice(0, 120).map((ch) => (
              <Link
                key={ch.id}
                href={`/read/${encodeURIComponent(book.id)}?chapter=${ch.index}`}
                className={`flex items-center justify-between px-3 py-2 text-xs transition ${
                  progress?.chapterIndex === ch.index
                    ? "bg-amber-600/10 font-semibold text-amber-700 dark:text-amber-300"
                    : isDark
                    ? "hover:bg-stone-800/70"
                    : "hover:bg-stone-50"
                }`}
              >
                <span className="truncate pr-3">{ch.title}</span>
                <span className="shrink-0 opacity-60">
                  {formatNumber(ch.wordCount)} chữ
                </span>
              </Link>
            ))}
            {book.chapters.length > 120 && (
              <div className="px-3 py-2 text-center text-xs opacity-65">
                Hiển thị 120 chương đầu · Mở trình đọc để xem toàn bộ mục lục
              </div>
            )}
          </div>
        </div>

        {/* Footer actions */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-stone-500/15 pt-4">
          <div className="flex items-center gap-2">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-500/10 dark:text-rose-400"
              >
                <Trash2 className="h-4 w-4" />
                Xóa truyện
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onDeleteBook(book.id)}
                  className="rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Xác nhận xóa
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-xl px-2.5 py-2 text-xs opacity-75 hover:opacity-100"
                >
                  Hủy
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleDownloadOriginal}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition ${
                isDark
                  ? "bg-stone-800 text-stone-300 hover:bg-stone-700"
                  : "bg-stone-200/70 text-stone-700 hover:bg-stone-200"
              }`}
            >
              <Download className="h-4 w-4" />
              Tải EPUB
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href={`/read/${encodeURIComponent(book.id)}`}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                isDark
                  ? "border-stone-700 bg-stone-800 text-stone-100 hover:bg-stone-700"
                  : "border-stone-300 bg-white text-stone-800 hover:bg-stone-50"
              }`}
            >
              <BookOpen className="h-4 w-4" />
              Đọc truyện
            </Link>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="rounded-xl bg-amber-600 px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-amber-700 disabled:opacity-50"
            >
              {saving ? "Đang lưu..." : "Lưu thay đổi"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
