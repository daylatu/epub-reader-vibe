"use client";

import { useState } from "react";
import { Bookmark, Volume2, X } from "lucide-react";
import type { BookmarkColor } from "@/types/epub";
import { BOOKMARK_COLORS, type ThemePalette } from "@/lib/constants";

interface BookmarkModalProps {
  open: boolean;
  chapterTitle: string;
  paragraphIndex: number;
  excerpt: string;
  palette: ThemePalette;
  onSave: (note: string, color: BookmarkColor) => void;
  onStartTtsHere?: () => void;
  onClose: () => void;
}

export function BookmarkModal({
  open,
  chapterTitle,
  paragraphIndex,
  excerpt,
  palette,
  onSave,
  onStartTtsHere,
  onClose,
}: BookmarkModalProps) {
  const [note, setNote] = useState("");
  const [color, setColor] = useState<BookmarkColor>("amber");

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl border p-5 shadow-2xl"
        style={{
          backgroundColor: palette.surface,
          borderColor: palette.border,
          color: palette.text,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-lora text-base font-bold">
            <Bookmark className="h-4 w-4" style={{ color: palette.accent }} />
            Đánh dấu &amp; Ghi chú
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 opacity-65 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-1 text-xs opacity-65">
          {chapterTitle} · Đoạn #{paragraphIndex + 1}
        </p>

        {excerpt && (
          <blockquote
            className="mt-3 line-clamp-4 rounded-xl border-l-3 p-3 text-xs italic leading-relaxed"
            style={{
              borderColor: BOOKMARK_COLORS[color].dot,
              backgroundColor: palette.bg,
            }}
          >
            “{excerpt}”
          </blockquote>
        )}

        <div className="mt-4">
          <div className="mb-1.5 text-xs font-medium opacity-75">Màu đánh dấu</div>
          <div className="flex gap-2">
            {(Object.keys(BOOKMARK_COLORS) as BookmarkColor[]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className="flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium transition"
                style={{
                  borderColor:
                    color === c ? BOOKMARK_COLORS[c].dot : palette.border,
                  backgroundColor:
                    color === c ? palette.bg : "transparent",
                }}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: BOOKMARK_COLORS[c].dot }}
                />
                {BOOKMARK_COLORS[c].label.split(" ")[0]}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <label className="text-xs font-medium opacity-75">
            Ghi chú cá nhân (tùy chọn)
          </label>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Cảm nghĩ, tên nhân vật, chi tiết cần nhớ..."
            className="mt-1.5 w-full rounded-xl border p-2.5 text-xs outline-none"
            style={{
              backgroundColor: palette.bg,
              borderColor: palette.border,
              color: palette.text,
            }}
          />
        </div>

        <div className="mt-5 flex items-center justify-between gap-2">
          {onStartTtsHere ? (
            <button
              type="button"
              onClick={() => {
                onStartTtsHere();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium"
              style={{
                borderColor: palette.border,
                backgroundColor: palette.bg,
              }}
            >
              <Volume2 className="h-3.5 w-3.5" style={{ color: palette.accent }} />
              Đọc từ đây
            </button>
          ) : (
            <span />
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-3 py-2 text-xs opacity-70 hover:opacity-100"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={() => {
                onSave(note.trim(), color);
                setNote("");
                onClose();
              }}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-white"
              style={{ backgroundColor: palette.accent }}
            >
              Lưu đánh dấu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
