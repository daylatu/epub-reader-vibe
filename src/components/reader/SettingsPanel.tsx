"use client";

import {
  AlignJustify,
  AlignLeft,
  BookOpen,
  RotateCcw,
  ScrollText,
  X,
} from "lucide-react";
import type {
  ReaderFontFamily,
  ReaderSettings,
  ReaderTheme,
} from "@/types/epub";
import {
  DEFAULT_READER_SETTINGS,
  READER_FONTS,
  READER_THEMES,
  type ThemePalette,
} from "@/lib/constants";

interface SettingsPanelProps {
  open: boolean;
  settings: ReaderSettings;
  palette: ThemePalette;
  onChange: (patch: Partial<ReaderSettings>) => void;
  onClose: () => void;
}

export function SettingsPanel({
  open,
  settings,
  palette,
  onChange,
  onClose,
}: SettingsPanelProps) {
  if (!open) return null;

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/35" onClick={onClose} />
      <aside
        className="fixed top-0 right-0 z-50 flex h-full w-full max-w-sm flex-col border-l shadow-2xl transition-transform"
        style={{
          backgroundColor: palette.surface,
          color: palette.text,
          borderColor: palette.border,
        }}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-4"
          style={{ borderColor: palette.border }}
        >
          <h2 className="font-lora text-lg font-bold">Tùy chỉnh giao diện đọc</h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onChange(DEFAULT_READER_SETTINGS)}
              title="Khôi phục mặc định"
              className="rounded-lg p-1.5 opacity-70 transition hover:opacity-100"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 opacity-70 transition hover:opacity-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-5 text-sm">
          {/* Reading Mode */}
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider opacity-65">
              Chế độ đọc
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChange({ readingMode: "vertical" })}
                className="flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition"
                style={{
                  borderColor:
                    settings.readingMode === "vertical"
                      ? palette.accent
                      : palette.border,
                  backgroundColor:
                    settings.readingMode === "vertical"
                      ? palette.accentSoft
                      : palette.bg,
                  color:
                    settings.readingMode === "vertical"
                      ? palette.accent
                      : palette.text,
                }}
              >
                <ScrollText className="h-4 w-4" />
                Cuộn dọc chương
              </button>
              <button
                type="button"
                onClick={() => onChange({ readingMode: "paginated" })}
                className="flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition"
                style={{
                  borderColor:
                    settings.readingMode === "paginated"
                      ? palette.accent
                      : palette.border,
                  backgroundColor:
                    settings.readingMode === "paginated"
                      ? palette.accentSoft
                      : palette.bg,
                  color:
                    settings.readingMode === "paginated"
                      ? palette.accent
                      : palette.text,
                }}
              >
                <BookOpen className="h-4 w-4" />
                Lật trang ngang
              </button>
            </div>
          </div>

          {/* Themes */}
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider opacity-65">
              Màu nền &amp; Ánh sáng
            </div>
            <div className="grid grid-cols-5 gap-2">
              {(Object.keys(READER_THEMES) as ReaderTheme[]).map((themeKey) => {
                const t = READER_THEMES[themeKey];
                const active = settings.theme === themeKey;
                return (
                  <button
                    key={themeKey}
                    type="button"
                    onClick={() => onChange({ theme: themeKey })}
                    title={`${t.label} — ${t.description}`}
                    className="flex flex-col items-center gap-1.5 rounded-xl border p-2 transition"
                    style={{
                      borderColor: active ? palette.accent : palette.border,
                      backgroundColor: active ? palette.accentSoft : "transparent",
                    }}
                  >
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-full border text-xs font-bold shadow-xs"
                      style={{
                        backgroundColor: t.bg,
                        color: t.text,
                        borderColor: t.border,
                      }}
                    >
                      Aa
                    </span>
                    <span className="line-clamp-1 text-[10px] font-medium">
                      {t.label.split(" ")[0]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Font Family */}
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider opacity-65">
              Phông chữ
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {(Object.keys(READER_FONTS) as ReaderFontFamily[]).map((fk) => {
                const f = READER_FONTS[fk];
                const active = settings.fontFamily === fk;
                return (
                  <button
                    key={fk}
                    type="button"
                    onClick={() => onChange({ fontFamily: fk })}
                    className="flex items-center justify-between rounded-xl border px-3 py-2 text-left transition"
                    style={{
                      borderColor: active ? palette.accent : palette.border,
                      backgroundColor: active ? palette.accentSoft : palette.bg,
                    }}
                  >
                    <span
                      className="text-sm font-medium"
                      style={{ fontFamily: f.cssValue }}
                    >
                      {f.label}
                    </span>
                    <span
                      className="text-xs opacity-65"
                      style={{ fontFamily: f.cssValue }}
                    >
                      {f.sample}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sliders */}
          <div className="space-y-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-semibold opacity-75">Cỡ chữ</span>
                <span className="font-mono font-semibold">
                  {settings.fontSize}px
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onChange({ fontSize: Math.max(14, settings.fontSize - 1) })
                  }
                  className="rounded-lg border px-2.5 py-1 text-xs font-bold"
                  style={{ borderColor: palette.border, backgroundColor: palette.bg }}
                >
                  A-
                </button>
                <input
                  type="range"
                  min={14}
                  max={30}
                  step={1}
                  value={settings.fontSize}
                  onChange={(e) =>
                    onChange({ fontSize: Number(e.target.value) })
                  }
                  className="flex-1 accent-amber-600"
                />
                <button
                  type="button"
                  onClick={() =>
                    onChange({ fontSize: Math.min(30, settings.fontSize + 1) })
                  }
                  className="rounded-lg border px-2.5 py-1 text-xs font-bold"
                  style={{ borderColor: palette.border, backgroundColor: palette.bg }}
                >
                  A+
                </button>
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-semibold opacity-75">Giãn dòng</span>
                <span className="font-mono">{settings.lineHeight.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={1.35}
                max={2.25}
                step={0.05}
                value={settings.lineHeight}
                onChange={(e) =>
                  onChange({ lineHeight: Number(e.target.value) })
                }
                className="w-full accent-amber-600"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-semibold opacity-75">Khoảng cách đoạn</span>
                <span className="font-mono">
                  {settings.paragraphSpacing.toFixed(2)}em
                </span>
              </div>
              <input
                type="range"
                min={0.4}
                max={1.8}
                step={0.1}
                value={settings.paragraphSpacing}
                onChange={(e) =>
                  onChange({ paragraphSpacing: Number(e.target.value) })
                }
                className="w-full accent-amber-600"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-semibold opacity-75">Độ rộng trang đọc</span>
                <span className="font-mono">{settings.maxWidth}px</span>
              </div>
              <input
                type="range"
                min={560}
                max={1020}
                step={20}
                value={settings.maxWidth}
                onChange={(e) =>
                  onChange({ maxWidth: Number(e.target.value) })
                }
                className="w-full accent-amber-600"
              />
            </div>
          </div>

          {/* Alignment & Typography Toggles */}
          <div className="space-y-3">
            <div>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider opacity-65">
                Căn lề văn bản
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onChange({ textAlign: "left" })}
                  className="flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-medium"
                  style={{
                    borderColor:
                      settings.textAlign === "left"
                        ? palette.accent
                        : palette.border,
                    backgroundColor:
                      settings.textAlign === "left"
                        ? palette.accentSoft
                        : palette.bg,
                  }}
                >
                  <AlignLeft className="h-4 w-4" />
                  Căn trái
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ textAlign: "justify" })}
                  className="flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-medium"
                  style={{
                    borderColor:
                      settings.textAlign === "justify"
                        ? palette.accent
                        : palette.border,
                    backgroundColor:
                      settings.textAlign === "justify"
                        ? palette.accentSoft
                        : palette.bg,
                  }}
                >
                  <AlignJustify className="h-4 w-4" />
                  Căn đều 2 bên
                </button>
              </div>
            </div>

            <label
              className="flex cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5"
              style={{ borderColor: palette.border, backgroundColor: palette.bg }}
            >
              <div>
                <div className="text-xs font-semibold">Thụt đầu dòng đoạn văn</div>
                <div className="text-[11px] opacity-65">
                  Kiểu trình bày sách in truyền thống
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.indentFirstLine}
                onChange={(e) =>
                  onChange({ indentFirstLine: e.target.checked })
                }
                className="h-4 w-4 accent-amber-600"
              />
            </label>

            <label
              className="flex cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5"
              style={{ borderColor: palette.border, backgroundColor: palette.bg }}
            >
              <div>
                <div className="text-xs font-semibold">Làm gọn văn bản EPUB</div>
                <div className="text-[11px] opacity-65">
                  Xóa dòng trống dư và lỗi giãn dấu câu
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.cleanConverterText}
                onChange={(e) =>
                  onChange({ cleanConverterText: e.target.checked })
                }
                className="h-4 w-4 accent-amber-600"
              />
            </label>

            <label
              className="flex cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5"
              style={{ borderColor: palette.border, backgroundColor: palette.bg }}
            >
              <div>
                <div className="text-xs font-semibold">Tự qua chương khi nghe TTS</div>
                <div className="text-[11px] opacity-65">
                  Đọc hết chương tự động chuyển sang chương kế
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.autoNextChapter}
                onChange={(e) =>
                  onChange({ autoNextChapter: e.target.checked })
                }
                className="h-4 w-4 accent-amber-600"
              />
            </label>
          </div>
        </div>
      </aside>
    </>
  );
}
