"use client";

import Link from "next/link";
import {
  BookOpen,
  CircleCheck,
  Clock,
  Ellipsis,
  Heart,
  Sparkles,
} from "lucide-react";
import type { BookMeta, ReadingProgress } from "@/types/epub";
import { STATUS_LABELS } from "@/lib/constants";
import {
  estimateReadingMinutes,
  formatNumber,
  formatRelativeTime,
} from "@/lib/text-utils";

const COVER_PALETTES = [
  "from-[#3B261D] via-[#5C3A28] to-[#261710]",
  "from-[#1B2C38] via-[#274457] to-[#111C24]",
  "from-[#223328] via-[#34503E] to-[#142018]",
  "from-[#3A2334] via-[#58344E] to-[#21131D]",
  "from-[#2E293D] via-[#473E5F] to-[#1A1624]",
  "from-[#40321E] via-[#664F2E] to-[#251C10]",
];

function getPaletteForTitle(title: string): string {
  let hash = 0;
  for (let i = 0; i < title.length; i++) {
    hash = (hash * 31 + title.charCodeAt(i)) | 0;
  }
  return COVER_PALETTES[Math.abs(hash) % COVER_PALETTES.length];
}

interface BookCardProps {
  book: BookMeta;
  progress?: ReadingProgress;
  viewMode: "grid" | "list";
  isDark: boolean;
  onToggleFavorite: (book: BookMeta) => void;
  onOpenDetail: (book: BookMeta) => void;
}

export function BookCard({
  book,
  progress,
  viewMode,
  isDark,
  onToggleFavorite,
  onOpenDetail,
}: BookCardProps) {
  const pct = progress?.percentage ?? 0;
  const currentCh = progress ? progress.chapterIndex + 1 : 1;
  const estMinutes = estimateReadingMinutes(book.totalWords);
  const palette = getPaletteForTitle(book.title);

  if (viewMode === "list") {
    return (
      <div
        className={`group flex items-center gap-4 rounded-2xl border p-3.5 transition-all hover:shadow-md ${
          isDark
            ? "border-stone-800 bg-stone-900/70 hover:border-amber-700/60"
            : "border-stone-200/90 bg-white/90 hover:border-amber-700/40"
        }`}
      >
        <Link
          href={`/read/${encodeURIComponent(book.id)}`}
          className="relative h-24 w-16 shrink-0 overflow-hidden rounded-lg shadow-sm"
        >
          {book.coverDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={book.coverDataUrl}
              alt={book.title}
              className="h-full w-full object-cover"
            />
          ) : (
            <div
              className={`flex h-full w-full flex-col justify-between bg-gradient-to-br ${palette} p-2 text-amber-50`}
            >
              <span className="line-clamp-3 font-lora text-[10px] font-semibold leading-tight">
                {book.title}
              </span>
              <span className="truncate text-[8px] opacity-75">{book.author}</span>
            </div>
          )}
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <Link
              href={`/read/${encodeURIComponent(book.id)}`}
              className="min-w-0 flex-1"
            >
              <h3 className="truncate font-lora text-base font-semibold transition-colors group-hover:text-amber-700 dark:group-hover:text-amber-400">
                {book.title}
              </h3>
              <p
                className={`mt-0.5 truncate text-xs ${
                  isDark ? "text-stone-400" : "text-stone-600"
                }`}
              >
                {book.author} · {book.chapterCount} chương · ~{formatNumber(estMinutes)} phút đọc
              </p>
            </Link>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => onToggleFavorite(book)}
                title={book.isFavorite ? "Bỏ yêu thích" : "Thêm vào yêu thích"}
                className={`rounded-lg p-1.5 transition ${
                  book.isFavorite
                    ? "text-rose-500"
                    : isDark
                    ? "text-stone-500 hover:bg-stone-800 hover:text-stone-300"
                    : "text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                }`}
              >
                <Heart
                  className="h-4 w-4"
                  fill={book.isFavorite ? "currentColor" : "none"}
                />
              </button>
              <button
                type="button"
                onClick={() => onOpenDetail(book)}
                title="Chi tiết & chỉnh sửa"
                className={`rounded-lg p-1.5 transition ${
                  isDark
                    ? "text-stone-400 hover:bg-stone-800 hover:text-stone-200"
                    : "text-stone-500 hover:bg-stone-100 hover:text-stone-800"
                }`}
              >
                <Ellipsis className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${
                book.readingStatus === "completed"
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : book.readingStatus === "reading"
                  ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                  : isDark
                  ? "bg-stone-800 text-stone-400"
                  : "bg-stone-100 text-stone-600"
              }`}
            >
              {book.readingStatus === "completed" && (
                <CircleCheck className="h-3 w-3" />
              )}
              {STATUS_LABELS[book.readingStatus]}
            </span>

            {book.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className={`rounded-full px-2 py-0.5 text-[11px] ${
                  isDark
                    ? "bg-stone-800 text-stone-300"
                    : "bg-stone-100 text-stone-700"
                }`}
              >
                #{tag}
              </span>
            ))}

            <span
              className={`ml-auto inline-flex items-center gap-1 text-[11px] ${
                isDark ? "text-stone-400" : "text-stone-500"
              }`}
            >
              <Clock className="h-3 w-3" />
              {formatRelativeTime(book.lastReadAt)}
            </span>
          </div>

          <div className="mt-2 flex items-center gap-3">
            <div
              className={`h-1.5 flex-1 overflow-hidden rounded-full ${
                isDark ? "bg-stone-800" : "bg-stone-200"
              }`}
            >
              <div
                className="h-full rounded-full bg-amber-600 transition-all"
                style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
              />
            </div>
            <span
              className={`w-24 text-right text-[11px] font-medium ${
                isDark ? "text-stone-400" : "text-stone-600"
              }`}
            >
              Ch.{currentCh}/{book.chapterCount} ({Math.round(pct)}%)
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`group relative flex flex-col overflow-hidden rounded-2xl border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl ${
        isDark
          ? "border-stone-800 bg-stone-900/75 hover:border-amber-700/60"
          : "border-stone-200/90 bg-white/95 hover:border-amber-700/40"
      }`}
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden">
        <Link
          href={`/read/${encodeURIComponent(book.id)}`}
          className="block h-full w-full"
        >
          {book.coverDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={book.coverDataUrl}
              alt={book.title}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div
              className={`flex h-full w-full flex-col justify-between bg-gradient-to-br ${palette} p-5 text-amber-50`}
            >
              <div className="flex items-center justify-between opacity-75">
                <Sparkles className="h-4 w-4" />
                <span className="text-[10px] tracking-widest uppercase">EPUB</span>
              </div>
              <div className="my-auto border-y border-amber-200/25 py-4 text-center">
                <h4 className="line-clamp-4 font-lora text-lg font-bold leading-snug">
                  {book.title}
                </h4>
              </div>
              <p className="truncate text-center text-xs text-amber-100/80">
                {book.author}
              </p>
            </div>
          )}

          {/* Subtle spine & hover overlay */}
          <div className="pointer-events-none absolute inset-y-0 left-0 w-2.5 bg-gradient-to-r from-black/30 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />

          {/* Hover CTA */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25 opacity-0 backdrop-blur-[1px] transition-opacity group-hover:opacity-100">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-lg">
              <BookOpen className="h-3.5 w-3.5" />
              {pct > 0 ? "Đọc tiếp" : "Đọc ngay"}
            </span>
          </div>
        </Link>

        {/* Top badges */}
        <div className="absolute top-2.5 right-2.5 left-2.5 flex items-start justify-between gap-2">
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold backdrop-blur-md ${
              book.readingStatus === "completed"
                ? "bg-emerald-600/90 text-white"
                : book.readingStatus === "reading"
                ? "bg-amber-600/90 text-white"
                : "bg-black/55 text-stone-100"
            }`}
          >
            {STATUS_LABELS[book.readingStatus]}
          </span>

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onToggleFavorite(book);
            }}
            title={book.isFavorite ? "Bỏ yêu thích" : "Yêu thích"}
            className={`rounded-full p-1.5 backdrop-blur-md transition ${
              book.isFavorite
                ? "bg-rose-500/90 text-white"
                : "bg-black/45 text-white/80 hover:bg-black/70 hover:text-white"
            }`}
          >
            <Heart
              className="h-3.5 w-3.5"
              fill={book.isFavorite ? "currentColor" : "none"}
            />
          </button>
        </div>

        {/* Bottom progress bar on cover */}
        <div className="pointer-events-none absolute right-2.5 bottom-2.5 left-2.5">
          <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-white/95">
            <span>
              Ch. {currentCh}/{book.chapterCount}
            </span>
            <span>{Math.round(pct)}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/25">
            <div
              className="h-full rounded-full bg-amber-400 transition-all"
              style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
            />
          </div>
        </div>
      </div>

      {/* Card Footer */}
      <div className="flex flex-1 flex-col justify-between p-3.5">
        <div>
          <div className="flex items-start justify-between gap-1.5">
            <Link
              href={`/read/${encodeURIComponent(book.id)}`}
              className="min-w-0 flex-1"
            >
              <h3 className="line-clamp-2 font-lora text-[15px] font-semibold leading-snug transition-colors group-hover:text-amber-700 dark:group-hover:text-amber-400">
                {book.title}
              </h3>
            </Link>
            <button
              type="button"
              onClick={() => onOpenDetail(book)}
              title="Thông tin & cài đặt truyện"
              className={`shrink-0 rounded-lg p-1 transition ${
                isDark
                  ? "text-stone-400 hover:bg-stone-800 hover:text-stone-200"
                  : "text-stone-500 hover:bg-stone-100 hover:text-stone-800"
              }`}
            >
              <Ellipsis className="h-4 w-4" />
            </button>
          </div>
          <p
            className={`mt-1 truncate text-xs ${
              isDark ? "text-stone-400" : "text-stone-600"
            }`}
          >
            {book.author}
          </p>
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2 pt-1">
          <div className="flex min-w-0 flex-wrap gap-1">
            {book.tags.slice(0, 2).map((tag) => (
              <span
                key={tag}
                className={`truncate rounded-md px-1.5 py-0.5 text-[10px] font-medium ${
                  isDark
                    ? "bg-stone-800 text-stone-300"
                    : "bg-stone-100 text-stone-700"
                }`}
              >
                {tag}
              </span>
            ))}
          </div>
          <span
            className={`shrink-0 text-[10px] ${
              isDark ? "text-stone-500" : "text-stone-400"
            }`}
          >
            {formatRelativeTime(book.lastReadAt)}
          </span>
        </div>
      </div>
    </div>
  );
}
