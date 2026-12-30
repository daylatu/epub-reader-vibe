"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle, Search, X } from "lucide-react";
import type { StoredChapter } from "@/types/epub";
import type { ThemePalette } from "@/lib/constants";
import { getAllChaptersForBook } from "@/lib/db";
import { searchChapterText, type SearchHit } from "@/lib/text-utils";

interface SearchDrawerProps {
  open: boolean;
  bookId: string;
  palette: ThemePalette;
  onJumpToChapter: (chapterIndex: number) => void;
  onClose: () => void;
}

export function SearchDrawer({
  open,
  bookId,
  palette,
  onJumpToChapter,
  onClose,
}: SearchDrawerProps) {
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const chaptersCacheRef = useRef<StoredChapter[] | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    chaptersCacheRef.current = null;
  }, [bookId]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  if (!open) return null;

  const runSearch = async () => {
    const q = query.trim();
    if (!q) {
      setHits([]);
      setHasSearched(false);
      return;
    }

    setSearching(true);
    try {
      if (!chaptersCacheRef.current) {
        chaptersCacheRef.current = await getAllChaptersForBook(bookId);
      }
      const results: SearchHit[] = [];
      for (const ch of chaptersCacheRef.current) {
        const hit = searchChapterText(ch.chapterIndex, ch.title, ch.text, q);
        if (hit) results.push(hit);
        if (results.length >= 120) break;
      }
      setHits(results);
      setHasSearched(true);
    } finally {
      setSearching(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/35" onClick={onClose} />
      <aside
        className="fixed top-0 right-0 z-50 flex h-full w-full max-w-md flex-col border-l shadow-2xl"
        style={{
          backgroundColor: palette.surface,
          color: palette.text,
          borderColor: palette.border,
        }}
      >
        <div
          className="flex items-center justify-between border-b px-4 py-3.5"
          style={{ borderColor: palette.border }}
        >
          <h2 className="font-lora text-base font-bold">
            Tìm kiếm nội dung trong truyện
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 opacity-70 transition hover:opacity-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch();
          }}
          className="flex gap-2 border-b p-3"
          style={{ borderColor: palette.border }}
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 opacity-50" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Nhập tên nhân vật, câu thoại, từ khóa..."
              className="w-full rounded-xl border py-2 pr-3 pl-9 text-xs outline-none"
              style={{
                backgroundColor: palette.bg,
                borderColor: palette.border,
                color: palette.text,
              }}
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="rounded-xl px-4 py-2 text-xs font-semibold text-white transition disabled:opacity-50"
            style={{ backgroundColor: palette.accent }}
          >
            {searching ? <LoaderCircle className="h-4 w-4 animate-spin" /> : "Tìm"}
          </button>
        </form>

        <div className="flex-1 space-y-2 overflow-y-auto p-3">
          {!hasSearched ? (
            <p className="py-10 text-center text-xs opacity-60">
              Tìm kiếm xuyên suốt tất cả các chương của cuốn truyện này.
            </p>
          ) : hits.length === 0 ? (
            <p className="py-10 text-center text-xs opacity-60">
              Không tìm thấy kết quả nào khớp “{query}”.
            </p>
          ) : (
            <>
              <div className="px-1 text-[11px] opacity-65">
                Tìm thấy trong {hits.length}
                {hits.length >= 120 ? "+" : ""} chương
              </div>
              {hits.map((hit) => {
                const before = hit.snippet.slice(0, hit.matchStartInSnippet);
                const match = hit.snippet.slice(
                  hit.matchStartInSnippet,
                  hit.matchStartInSnippet + hit.matchLength
                );
                const after = hit.snippet.slice(
                  hit.matchStartInSnippet + hit.matchLength
                );

                return (
                  <button
                    key={hit.chapterIndex}
                    type="button"
                    onClick={() => {
                      onJumpToChapter(hit.chapterIndex);
                      onClose();
                    }}
                    className="block w-full rounded-2xl border p-3 text-left text-xs transition hover:opacity-90"
                    style={{
                      borderColor: palette.border,
                      backgroundColor: palette.bg,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="line-clamp-1 font-semibold"
                        style={{ color: palette.accent }}
                      >
                        {hit.chapterTitle}
                      </span>
                      <span
                        className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium"
                        style={{ backgroundColor: palette.accentSoft }}
                      >
                        {hit.matchCount} lần
                      </span>
                    </div>
                    <p className="mt-1.5 line-clamp-3 leading-relaxed opacity-85">
                      {before}
                      <mark
                        className="rounded px-0.5 font-semibold"
                        style={{
                          backgroundColor: palette.accentSoft,
                          color: palette.accent,
                        }}
                      >
                        {match}
                      </mark>
                      {after}
                    </p>
                  </button>
                );
              })}
            </>
          )}
        </div>
      </aside>
    </>
  );
}
