"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ThemePalette } from "@/lib/constants";

const COLUMN_GAP = 48;

interface PaginatedBookViewProps {
  chapterIndex: number;
  chapterTitle: string;
  totalChapters: number;
  html: string;
  assetUrlMap: Map<string, string>;
  bookmarkedParagraphs: Set<number>;
  activeTtsBlockIndex: number | null;
  initialPageIndex: number;
  startAtLastPage: boolean;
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
  onPageProgress: (
    pageIndex: number,
    totalPages: number,
    visibleParagraphIndex: number
  ) => void;
  onToggleBars: () => void;
  onPrevChapterEnd: () => void;
  onNextChapter: () => void;
  onInternalLinkClick: (href: string) => void;
  onOpenBlockAction: (blockIndex: number, excerpt: string) => void;
  onContentReady: (contentRoot: HTMLElement) => void;
}

export function PaginatedBookView({
  chapterIndex,
  chapterTitle,
  totalChapters,
  html,
  assetUrlMap,
  bookmarkedParagraphs,
  activeTtsBlockIndex,
  initialPageIndex,
  startAtLastPage,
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
  onPageProgress,
  onToggleBars,
  onPrevChapterEnd,
  onNextChapter,
  onInternalLinkClick,
  onOpenBlockAction,
  onContentReady,
}: PaginatedBookViewProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const colsRef = useRef<HTMLDivElement>(null);

  const [size, setSize] = useState({ width: 680, height: 520 });
  const [pageIndex, setPageIndex] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const ratioRef = useRef(0);
  const initializedChapterRef = useRef<number | null>(null);
  const prevTtsBlockRef = useRef<number | null>(null);

  const stride = size.width + COLUMN_GAP;

  const measurePages = useCallback((): number => {
    const el = colsRef.current;
    if (!el || size.width <= 0) return 1;
    const sw = el.scrollWidth;
    const pages = Math.max(1, Math.ceil((sw + COLUMN_GAP - 8) / stride));
    return pages;
  }, [size.width, stride]);

  // Observe viewport size
  useLayoutEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;

    const updateSize = () => {
      const rect = vp.getBoundingClientRect();
      const w = Math.max(260, Math.floor(rect.width));
      const h = Math.max(280, Math.floor(rect.height));
      setSize((prev) =>
        prev.width === w && prev.height === h ? prev : { width: w, height: h }
      );
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(vp);
    return () => ro.disconnect();
  }, []);

  // Inject HTML & hydrate images
  useEffect(() => {
    const colsEl = colsRef.current;
    if (!colsEl) return;

    colsEl.innerHTML = html;

    const assetEls = colsEl.querySelectorAll<HTMLElement>("[data-epub-asset]");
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

    onContentReady(colsEl);

    const recalcOnImgLoad = () => {
      const pages = measurePages();
      setTotalPages(pages);
    };
    colsEl.addEventListener("load", recalcOnImgLoad, true);
    return () => {
      colsEl.removeEventListener("load", recalcOnImgLoad, true);
    };
  }, [html, assetUrlMap, measurePages, onContentReady]);

  // Compute total pages & restore position on chapter or typography changes
  useEffect(() => {
    const colsEl = colsRef.current;
    if (!colsEl) return;

    const raf = requestAnimationFrame(() => {
      const pages = measurePages();
      setTotalPages(pages);

      const isNewChapter = initializedChapterRef.current !== chapterIndex;
      initializedChapterRef.current = chapterIndex;

      let nextPage = 0;
      if (isNewChapter) {
        if (targetFragment) {
          const fragEl = colsEl.querySelector<HTMLElement>(
            `[id="${CSS.escape(targetFragment)}"]`
          );
          if (fragEl) {
            nextPage = Math.min(
              pages - 1,
              Math.max(0, Math.floor(fragEl.offsetLeft / stride))
            );
          }
        } else if (targetParagraphIndex !== null) {
          const pEl = colsEl.querySelector<HTMLElement>(
            `[data-block-idx="${targetParagraphIndex}"]`
          );
          if (pEl) {
            nextPage = Math.min(
              pages - 1,
              Math.max(0, Math.floor(pEl.offsetLeft / stride))
            );
          }
        } else if (startAtLastPage) {
          nextPage = pages - 1;
        } else {
          nextPage = Math.min(pages - 1, Math.max(0, initialPageIndex));
        }
      } else {
        // Typography or viewport resize: maintain proportional reading position
        nextPage = Math.min(
          pages - 1,
          Math.max(0, Math.round(ratioRef.current * Math.max(0, pages - 1)))
        );
      }

      setPageIndex(nextPage);
      ratioRef.current = pages > 1 ? nextPage / (pages - 1) : 0;
    });

    return () => cancelAnimationFrame(raf);
  }, [
    chapterIndex,
    html,
    size.width,
    size.height,
    fontSize,
    lineHeight,
    paragraphSpacing,
    fontFamilyCss,
    textAlign,
    indentFirstLine,
    stride,
    measurePages,
    initialPageIndex,
    startAtLastPage,
    targetFragment,
    targetParagraphIndex,
  ]);

  // Apply bookmark & TTS highlights and auto-turn page when active TTS block changes
  useEffect(() => {
    const colsEl = colsRef.current;
    if (!colsEl) return;

    const ttsChanged = prevTtsBlockRef.current !== activeTtsBlockIndex;
    prevTtsBlockRef.current = activeTtsBlockIndex;

    const blocks = colsEl.querySelectorAll<HTMLElement>("[data-block-idx]");
    blocks.forEach((el) => {
      const idx = Number(el.getAttribute("data-block-idx"));
      el.classList.toggle("bookmarked-block", bookmarkedParagraphs.has(idx));
      const isTtsActive = activeTtsBlockIndex === idx;
      el.classList.toggle("tts-active-block", isTtsActive);
      if (isTtsActive && ttsChanged && stride > 0) {
        const targetPage = Math.min(
          totalPages - 1,
          Math.max(0, Math.floor(el.offsetLeft / stride))
        );
        setPageIndex(targetPage);
      }
    });
  }, [html, bookmarkedParagraphs, activeTtsBlockIndex, stride, totalPages]);

  const computeFirstBlockOnPage = useCallback(
    (pg: number): number => {
      const colsEl = colsRef.current;
      if (!colsEl) return 0;
      const pageLeft = pg * stride;
      const blocks = colsEl.querySelectorAll<HTMLElement>("[data-block-idx]");
      for (let i = 0; i < blocks.length; i++) {
        if (blocks[i].offsetLeft >= pageLeft - 10) {
          return Number(blocks[i].getAttribute("data-block-idx")) || 0;
        }
      }
      return 0;
    },
    [stride]
  );

  // Sync page progress upward
  useEffect(() => {
    ratioRef.current = totalPages > 1 ? pageIndex / (totalPages - 1) : 0;
    onPageProgress(
      pageIndex,
      totalPages,
      computeFirstBlockOnPage(pageIndex)
    );
  }, [pageIndex, totalPages, onPageProgress, computeFirstBlockOnPage]);

  const goPrevPage = useCallback(() => {
    if (pageIndex > 0) {
      setPageIndex((p) => p - 1);
    } else {
      onPrevChapterEnd();
    }
  }, [pageIndex, onPrevChapterEnd]);

  const goNextPage = useCallback(() => {
    if (pageIndex < totalPages - 1) {
      setPageIndex((p) => p + 1);
    } else {
      onNextChapter();
    }
  }, [pageIndex, totalPages, onNextChapter]);

  // Keyboard page navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowRight" || e.key === "PageDown") {
        e.preventDefault();
        goNextPage();
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        goPrevPage();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [goNextPage, goPrevPage]);

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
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

    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    if (relX < 0.28) {
      goPrevPage();
    } else if (relX > 0.72) {
      goNextPage();
    } else {
      onToggleBars();
    }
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

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.changedTouches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!touchStartRef.current) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0) {
        goNextPage();
      } else {
        goPrevPage();
      }
    }
  };

  return (
    <div
      onClick={handleStageClick}
      onDoubleClick={handleDoubleClick}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="flex h-full w-full flex-col px-5 pt-14 pb-12 sm:px-10"
    >
      {/* Subtle Book Header */}
      <div
        className="mx-auto mb-2 flex w-full items-center justify-between text-[11px]"
        style={{ maxWidth: `${maxWidth}px`, color: palette.textMuted }}
      >
        <span className="truncate pr-4">{chapterTitle}</span>
        <span className="shrink-0 font-mono">
          Ch.{chapterIndex + 1}/{totalChapters}
        </span>
      </div>

      {/* Measured viewport clipping container */}
      <div
        ref={viewportRef}
        className="relative mx-auto w-full flex-1 overflow-hidden"
        style={{ maxWidth: `${maxWidth}px` }}
      >
        <div
          ref={colsRef}
          className="epub-content epub-paginated-columns select-text"
          style={
            {
              width: `${size.width}px`,
              height: `${size.height}px`,
              columnWidth: `${size.width}px`,
              columnGap: `${COLUMN_GAP}px`,
              transform: `translateX(-${pageIndex * stride}px)`,
              transition: "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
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
      </div>

      {/* Subtle Page Footer */}
      <div
        className="mx-auto mt-2 flex w-full items-center justify-between text-[11px]"
        style={{ maxWidth: `${maxWidth}px`, color: palette.textMuted }}
      >
        <span>Chạm trái/phải để lật trang · Giữa để bật menu</span>
        <span className="font-mono font-semibold">
          Trang {pageIndex + 1} / {totalPages}
        </span>
      </div>
    </div>
  );
}
