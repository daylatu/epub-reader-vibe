import type {
  BookmarkColor,
  ReaderFontFamily,
  ReaderSettings,
  ReaderTheme,
  ReadingStatus,
} from "@/types/epub";

export interface ThemePalette {
  id: ReaderTheme;
  label: string;
  description: string;
  bg: string;
  surface: string;
  surfaceMuted: string;
  text: string;
  textMuted: string;
  border: string;
  accent: string;
  accentSoft: string;
  quoteBg: string;
  ttsBg: string;
  isDark: boolean;
}

export const READER_THEMES: Record<ReaderTheme, ThemePalette> = {
  light: {
    id: "light",
    label: "Giấy Trắng",
    description: "Sáng rõ như trang sách in",
    bg: "#FFFFFF",
    surface: "#F8F7F4",
    surfaceMuted: "#EFECE6",
    text: "#1F2328",
    textMuted: "#656D76",
    border: "#E5E0D8",
    accent: "#9A4D1E",
    accentSoft: "rgba(154, 77, 30, 0.11)",
    quoteBg: "rgba(154, 77, 30, 0.06)",
    ttsBg: "rgba(154, 77, 30, 0.14)",
    isDark: false,
  },
  sepia: {
    id: "sepia",
    label: "Vàng Giấy Cổ",
    description: "Ấm dịu, giảm mỏi mắt ban ngày",
    bg: "#F6EFE0",
    surface: "#EDE3CE",
    surfaceMuted: "#E4D7BE",
    text: "#3B2F23",
    textMuted: "#766552",
    border: "#DDD0B8",
    accent: "#8C4419",
    accentSoft: "rgba(140, 68, 25, 0.12)",
    quoteBg: "rgba(140, 68, 25, 0.07)",
    ttsBg: "rgba(140, 68, 25, 0.16)",
    isDark: false,
  },
  sage: {
    id: "sage",
    label: "Xanh Dịu Mắt",
    description: "Tông xanh lục nhạt thư giãn",
    bg: "#E8F0E7",
    surface: "#DCE7DB",
    surfaceMuted: "#D1DFCF",
    text: "#1D2A20",
    textMuted: "#526656",
    border: "#C7D7C5",
    accent: "#2A6B4A",
    accentSoft: "rgba(42, 107, 74, 0.12)",
    quoteBg: "rgba(42, 107, 74, 0.07)",
    ttsBg: "rgba(42, 107, 74, 0.16)",
    isDark: false,
  },
  dark: {
    id: "dark",
    label: "Đêm Dịu",
    description: "Tối êm dịu cho đọc ban đêm",
    bg: "#18191D",
    surface: "#22242A",
    surfaceMuted: "#2B2E36",
    text: "#D6D3CB",
    textMuted: "#8F939D",
    border: "#32353E",
    accent: "#D99B52",
    accentSoft: "rgba(217, 155, 82, 0.15)",
    quoteBg: "rgba(217, 155, 82, 0.08)",
    ttsBg: "rgba(217, 155, 82, 0.18)",
    isDark: true,
  },
  amoled: {
    id: "amoled",
    label: "Đen Tuyền",
    description: "Nền đen tuyệt đối cho màn OLED",
    bg: "#000000",
    surface: "#111214",
    surfaceMuted: "#1B1D21",
    text: "#C9C6BE",
    textMuted: "#7E828C",
    border: "#25272C",
    accent: "#E0A458",
    accentSoft: "rgba(224, 164, 88, 0.16)",
    quoteBg: "rgba(224, 164, 88, 0.09)",
    ttsBg: "rgba(224, 164, 88, 0.2)",
    isDark: true,
  },
};

export interface FontOption {
  id: ReaderFontFamily;
  label: string;
  sample: string;
  cssValue: string;
}

export const READER_FONTS: Record<ReaderFontFamily, FontOption> = {
  lora: {
    id: "lora",
    label: "Lora (Sách văn học)",
    sample: "Nét chữ thanh thoát",
    cssValue: "var(--font-lora), Georgia, serif",
  },
  "noto-serif": {
    id: "noto-serif",
    label: "Noto Serif (Cân đối)",
    sample: "Rõ dấu tiếng Việt",
    cssValue: "var(--font-noto-serif), Georgia, serif",
  },
  merriweather: {
    id: "merriweather",
    label: "Merriweather (Đậm nét)",
    sample: "Dễ đọc cỡ chữ nhỏ",
    cssValue: "var(--font-merriweather), Georgia, serif",
  },
  vietnam: {
    id: "vietnam",
    label: "Be Vietnam Pro (Không chân)",
    sample: "Hiện đại, sắc nét",
    cssValue: "var(--font-be-vietnam-pro), system-ui, sans-serif",
  },
  "system-serif": {
    id: "system-serif",
    label: "Georgia / Times",
    sample: "Serif truyền thống",
    cssValue: "Georgia, 'Times New Roman', serif",
  },
  mono: {
    id: "mono",
    label: "JetBrains Mono",
    sample: "Đều nét kiểu máy chữ",
    cssValue: "var(--font-jetbrains-mono), monospace",
  },
};

export const DEFAULT_READER_SETTINGS: ReaderSettings = {
  theme: "sepia",
  fontFamily: "lora",
  fontSize: 19,
  lineHeight: 1.78,
  paragraphSpacing: 1.05,
  maxWidth: 740,
  textAlign: "left",
  indentFirstLine: false,
  readingMode: "vertical",
  cleanConverterText: false,
  autoNextChapter: false,
  ttsRate: 1.0,
  ttsVoiceUri: "",
};

export const STATUS_LABELS: Record<ReadingStatus, string> = {
  unread: "Chưa đọc",
  reading: "Đang đọc",
  completed: "Đã đọc xong",
};

export const SUGGESTED_TAGS = [
  "Tiên hiệp",
  "Huyền huyễn",
  "Ngôn tình",
  "Đô thị",
  "Kiếm hiệp",
  "Trinh thám",
  "Light Novel",
  "Khoa huyễn",
  "Kinh dị",
  "Văn học",
];

export const BOOKMARK_COLORS: Record<
  BookmarkColor,
  { label: string; badge: string; dot: string }
> = {
  amber: {
    label: "Vàng hổ phách",
    badge: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
    dot: "#D97706",
  },
  emerald: {
    label: "Xanh ngọc",
    badge: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    dot: "#059669",
  },
  sky: {
    label: "Xanh trời",
    badge: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
    dot: "#0284C7",
  },
  rose: {
    label: "Hồng đỏ",
    badge: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
    dot: "#E11D48",
  },
};
