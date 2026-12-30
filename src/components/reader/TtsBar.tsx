"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Square,
  Volume2,
  X,
} from "lucide-react";
import type { ThemePalette } from "@/lib/constants";
import type { SpeakableSegment } from "@/lib/text-utils";

interface TtsBarProps {
  open: boolean;
  isPlaying: boolean;
  isPaused: boolean;
  segments: SpeakableSegment[];
  currentSegmentIndex: number;
  rate: number;
  voiceUri: string;
  palette: ThemePalette;
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  onPrev: () => void;
  onNext: () => void;
  onRateChange: (rate: number) => void;
  onVoiceChange: (uri: string) => void;
  onClose: () => void;
}

const SPEED_OPTIONS = [0.75, 0.9, 1.0, 1.15, 1.3, 1.5, 1.75, 2.0];

export function TtsBar({
  open,
  isPlaying,
  isPaused,
  segments,
  currentSegmentIndex,
  rate,
  voiceUri,
  palette,
  onPlay,
  onPause,
  onStop,
  onPrev,
  onNext,
  onRateChange,
  onVoiceChange,
  onClose,
}: TtsBarProps) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      setVoices(list);
    };
    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
    };
  }, []);

  const sortedVoices = useMemo(() => {
    return [...voices].sort((a, b) => {
      const aVi = a.lang.toLowerCase().startsWith("vi") ? 0 : 1;
      const bVi = b.lang.toLowerCase().startsWith("vi") ? 0 : 1;
      if (aVi !== bVi) return aVi - bVi;
      return a.name.localeCompare(b.name);
    });
  }, [voices]);

  if (!open) return null;

  const supported =
    typeof window !== "undefined" && "speechSynthesis" in window;

  return (
    <div
      className="fixed bottom-16 left-1/2 z-40 w-[94%] max-w-xl -translate-x-1/2 rounded-2xl border p-3 shadow-2xl backdrop-blur-md"
      style={{
        backgroundColor: palette.surface,
        borderColor: palette.border,
        color: palette.text,
      }}
    >
      {!supported ? (
        <div className="flex items-center justify-between text-xs">
          <span>Trình duyệt này chưa hỗ trợ đọc giọng nói (Web Speech API).</span>
          <button type="button" onClick={onClose} className="p-1">
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <Volume2 className="h-4 w-4" style={{ color: palette.accent }} />
              <span>Nghe đọc truyện (TTS)</span>
              <span className="font-mono text-[11px] opacity-65">
                {segments.length > 0
                  ? `${Math.min(currentSegmentIndex + 1, segments.length)}/${segments.length}`
                  : "0/0"}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <select
                value={rate}
                onChange={(e) => onRateChange(Number(e.target.value))}
                title="Tốc độ đọc"
                className="rounded-lg border px-2 py-1 text-[11px] font-mono outline-none"
                style={{
                  backgroundColor: palette.bg,
                  borderColor: palette.border,
                  color: palette.text,
                }}
              >
                {SPEED_OPTIONS.map((sp) => (
                  <option key={sp} value={sp}>
                    {sp}x
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={onClose}
                title="Đóng bảng đọc"
                className="rounded-lg p-1 opacity-65 hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onPrev}
                title="Đoạn trước"
                className="rounded-xl border p-2 transition hover:opacity-80"
                style={{ borderColor: palette.border, backgroundColor: palette.bg }}
              >
                <SkipBack className="h-4 w-4" />
              </button>

              {isPlaying && !isPaused ? (
                <button
                  type="button"
                  onClick={onPause}
                  title="Tạm dừng"
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-white transition"
                  style={{ backgroundColor: palette.accent }}
                >
                  <Pause className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onPlay}
                  title={isPaused ? "Tiếp tục" : "Bắt đầu đọc"}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-white transition"
                  style={{ backgroundColor: palette.accent }}
                >
                  <Play className="h-4 w-4" />
                </button>
              )}

              <button
                type="button"
                onClick={onNext}
                title="Đoạn tiếp theo"
                className="rounded-xl border p-2 transition hover:opacity-80"
                style={{ borderColor: palette.border, backgroundColor: palette.bg }}
              >
                <SkipForward className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={onStop}
                title="Dừng hẳn"
                className="rounded-xl border p-2 transition hover:opacity-80"
                style={{ borderColor: palette.border, backgroundColor: palette.bg }}
              >
                <Square className="h-3.5 w-3.5" />
              </button>
            </div>

            <select
              value={voiceUri}
              onChange={(e) => onVoiceChange(e.target.value)}
              className="min-w-0 flex-1 rounded-xl border px-2.5 py-2 text-xs outline-none"
              style={{
                backgroundColor: palette.bg,
                borderColor: palette.border,
                color: palette.text,
              }}
            >
              <option value="">Giọng mặc định (ưu tiên Tiếng Việt)</option>
              {sortedVoices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
    </div>
  );
}
