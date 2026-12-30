"use client";

import { useEffect, useRef } from "react";
import { ArrowLeft, ArrowRight, CircleCheck } from "lucide-react";
import type { ChapterSummary } from "@/types/epub";
import type { ThemePalette } from "@/lib/constants";
import {
  estimateReadingMinutes,
  formatNumber,
} from "@/lib/text-utils";

interface VerticalChapterViewProps {
  chapterIndex: number;
  chapterTitle: string;
  chapterWordCount: number;
  totalChapters: number;
  prevChapter?: ChapterSummary;
  nextChapter?: ChapterSummary;
  html: string;
  assetUrlMap: Map<string, string>;
  bookmarkedParagraphs: Set<number>;
  activeTtsBlockIndex: number | null;
  restoreScrollRatio: number | null;
  targetFragment?: string;
  targetParagraphIndex: number | null;
  palette: ThemePalette;
  fontFamilyCss: string;
  fontSize: number;
  lineHeight: number;
  paragraphSpacing: number;
  maxWidth: number;
  textAlign: "left" | "justify";
  indentFirstLine: boolean;
  isCompleted: boolean;
  onScrollProgress: (ratio: number, visibleParagraphIndex: number) => void;
  onToggleBars: () => void;
  onPrevChapter: () => void;
  onNextChapter: () => void;
  onMarkCompleted: () => void;
  onInternalLinkClick: (href: string) => void;
  onOpenBlockAction: (blockIndex: number, excerpt: string) => void;
  onContentReady: (contentRoot: HTMLElement) => void;
}

export function VerticalChapterView({
  chapterIndex,
  chapterTitle,
  chapterWordCount,
  totalChapters,
  prevChapter,
  nextChapter,
  html,
  assetUrlMap,
  bookmarkedParagraphs,
  activeTtsBlockIndex,
  restoreScrollRatio,
  targetFragment,
  targetParagraphIndex,
  palette,
  fontFamilyCss,
  fontSize,
  lineHeight,
  paragraphSpacing,
  maxWidth,
  textAlign,
  indentFirstLine,
  isCompleted,
  onScrollProgress,
  onToggleBars,
  onPrevChapter,
  onNextChapter,
  onMarkCompleted,
  onInternalLinkClick,
  onOpenBlockAction,
  onContentReady,
}: VerticalChapterViewProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const scrollSaveTimerRef = useRef<number | null>(null);
  const lastChapterKeyRef = useRef<number | null>(null);

  // Inject HTML & hydrate EPUB image assets once per chapter HTML change
  useEffect(() => {
    const contentEl = contentRef.current;
    const scroller = scrollerRef.current;
    if (!contentEl || !scroller) return;

    const isChapterSwitch = lastChapterKeyRef.current !== chapterIndex;
    lastChapterKeyRef.current = chapterIndex;

    contentEl.innerHTML = html;

    // Hydrate embedded EPUB images
    const assetEls = contentEl.querySelectorAll<HTMLElement>("[data-epub-asset]");
    assetEls.forEach((el) => {
      const path = el.getAttribute("data-epub-asset");
      if (!path) return;
      const url =
        assetUrlMap.get(path) ?? assetUrlMap.get(path.toLowerCase());
      if (!url) return;
      if (el.tagName.toLowerCase() === "img") {
        el.setAttribute("src", url);
      } else {
        el.setAttribute("href", url);
      }
    });

    onContentReady(contentEl);

    if (!isChapterSwitch) return;

    // Restore position: fragment -> paragraph -> saved ratio -> top
    requestAnimationFrame(() => {
      if (targetFragment) {
        const targetEl = contentEl.querySelector<HTMLElement>(
          `[id="${CSS.escape(targetFragment)}"]`
        );
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: "auto", block: "start" });
          return;
        }
      }
      if (targetParagraphIndex !== null) {
        const pEl = contentEl.querySelector<HTMLElement>(
          `[data-block-idx="${targetParagraphIndex}"]`
        );
        if (pEl) {
          pEl.scrollIntoView({ behavior: "auto", block: "center" });
          return;
        }
      }
      if (restoreScrollRatio !== null && restoreScrollRatio > 0) {
        const maxScroll = scroller.scrollHeight - scroller.clientHeight;
        if (maxScroll > 0) {
          scroller.scrollTop = Math.round(maxScroll * restoreScrollRatio);
          return;
        }
      }
      scroller.scrollTop = 0;
    });
  }, [
    chapterIndex,
    html,
    assetUrlMap,
    targetFragment,
    targetParagraphIndex,
    restoreScrollRatio,
    onContentReady,
  ]);

  // Apply bookmark & TTS highlights without touching innerHTML
  useEffect(() => {
    const contentEl = contentRef.current;
    if (!contentEl) return;

    const blocks = contentEl.querySelectorAll<HTMLElement>("[data-block-idx]");
    blocks.forEach((el) => {
      const idx = Number(el.getAttribute("data-block-idx"));
      el.classList.toggle("bookmarked-block", bookmarkedParagraphs.has(idx));
      const isTtsActive = activeTtsBlockIndex === idx;
      el.classList.toggle("tts-active-block", isTtsActive);
      if (isTtsActive) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    });
  }, [html, bookmarkedParagraphs, activeTtsBlockIndex]);

  const computeVisibleBlock = (): number => {
    const contentEl = contentRef.current;
    const scroller = scrollerRef.current;
    if (!contentEl || !scroller) return 0;
    const topEdge = scroller.getBoundingClientRect().top + 90;
    const blocks = contentEl.querySelectorAll<HTMLElement>("[data-block-idx]");
    for (let i = 0; i < blocks.length; i++) {
      const rect = blocks[i].getBoundingClientRect();
      if (rect.bottom >= topEdge) {
        return Number(blocks[i].getAttribute("data-block-idx")) || 0;
      }
    }
    return 0;
  };

  const handleScroll = () => {
    if (scrollSaveTimerRef.current) {
      window.clearTimeout(scrollSaveTimerRef.current);
    }
    scrollSaveTimerRef.current = window.setTimeout(() => {
      const scroller = scrollerRef.current;
      if (!scroller) return;
      const maxScroll = Math.max(1, scroller.scrollHeight - scroller.clientHeight);
      const ratio = Math.min(1, Math.max(0, scroller.scrollTop / maxScroll));
      onScrollProgress(ratio, computeVisibleBlock());
    }, 250);
  };

  useEffect(() => {
    return () => {
      if (scrollSaveTimerRef.current) {
        window.clearTimeout(scrollSaveTimerRef.current);
      }
    };
  }, []);

  const handleContentClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const epubLink = target.closest<HTMLElement>("[data-epub-href]");
    if (epubLink) {
      e.preventDefault();
      e.stopPropagation();
      const href = epubLink.getAttribute("data-epub-href");
      if (href) onInternalLinkClick(href);
      return;
    }

    if (target.closest("a")) return;

    const sel = window.getSelection();
    if (sel && sel.toString().trim().length > 0) return;

    onToggleBars();
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const block = target.closest<HTMLElement>("[data-block-idx]");
    if (!block) return;
    const idx = Number(block.getAttribute("data-block-idx"));
    const excerpt = (block.textContent ?? "").replace(/\s+/g, " ").trim();
    if (!Number.isNaN(idx) && excerpt) {
      onOpenBlockAction(idx, excerpt);
    }
  };

  return (
    <div
      ref={scrollerRef}
      onScroll={handleScroll}
      className="h-full w-full overflow-y-auto px-4 pt-20 pb-28 sm:px-8"
    >
      <article
        className="mx-auto w-full"
        style={{ maxWidth: `${maxWidth}px` }}
      >
        {/* Chapter Header */}
        <header
          className="mb-8 border-b pb-6 text-center"
          style={{ borderColor: palette.border }}
        >
          <div
            className="text-xs font-semibold uppercase tracking-widest"
            style={{ color: palette.accent }}
          >
            Chương {chapterIndex + 1} / {totalChapters}
          </div>
          <h1
            className="mt-2 font-bold leading-snug"
            style={{
              fontFamily: fontFamilyCss,
              fontSize: `${Math.round(fontSize * 1.45)}px`,
            }}
          >
            {chapterTitle}
          </h1>
          <div className="mt-2 text-xs" style={{ color: palette.textMuted }}>
            {formatNumber(chapterWordCount)} chữ · ~
            {estimateReadingMinutes(chapterWordCount)} phút đọc · Nhấp đúp đoạn văn để đánh dấu
          </div>
        </header>

        {/* Chapter Body */}
        <div
          ref={contentRef}
          onClick={handleContentClick}
          onDoubleClick={handleDoubleClick}
          className="epub-content select-text"
          style={
            {
              fontFamily: fontFamilyCss,
              fontSize: `${fontSize}px`,
              lineHeight,
              textAlign,
              "--reader-para-spacing": `${paragraphSpacing}em`,
              "--reader-text-indent": indentFirstLine ? "1.8em" : "0em",
              "--reader-accent": palette.accent,
              "--reader-quote-bg": palette.quoteBg,
              "--reader-tts-bg": palette.ttsBg,
            } as React.CSSProperties
          }
        />

        {/* End of chapter navigation */}
        <footer
          className="mt-14 border-t pt-8"
          style={{ borderColor: palette.border }}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              disabled={!prevChapter}
              onClick={onPrevChapter}
              className="flex flex-1 items-center gap-3 rounded-2xl border px-4 py-3.5 text-left transition disabled:cursor-not-allowed disabled:opacity-35"
              style={{
                borderColor: palette.border,
                backgroundColor: palette.surface,
              }}
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] opacity-60">Chương trước</div>
                <div className="truncate text-xs font-semibold">
                  {prevChapter ? prevChapter.title : "Đầu truyện"}
                </div>
              </div>
            </button>

            {nextChapter ? (
              <button
                type="button"
                onClick={onNextChapter}
                className="flex flex-1 items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-left text-white shadow-md transition hover:opacity-95"
                style={{ backgroundColor: palette.accent }}
              >
                <div className="min-w-0">
                  <div className="text-[11px] opacity-80">Đọc tiếp chương sau</div>
                  <div className="truncate text-xs font-semibold">
                    {nextChapter.title}
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onMarkCompleted}
                className="flex flex-1 items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-xs font-semibold text-white shadow-md transition"
                style={{
                  backgroundColor: isCompleted ? "#15803D" : palette.accent,
                }}
              >
                <CircleCheck className="h-4 w-4" />
                {isCompleted
                  ? "Đã hoàn thành truyện"
                  : "Đánh dấu đã đọc xong truyện"}
              </button>
            )}
          </div>
        </footer>
      </article>
    </div>
  );
}
