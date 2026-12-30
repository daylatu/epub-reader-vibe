import JSZip from "jszip";
import type {
  BookMeta,
  ChapterSummary,
  ParsedEpubResult,
  StoredAsset,
  StoredChapter,
  TocItem,
} from "@/types/epub";
import { countWords } from "./text-utils";

interface ManifestItem {
  id: string;
  href: string; // resolved zip path
  rawHref: string;
  mediaType: string;
  properties: string;
}

const ALLOWED_INLINE_STYLES = new Set([
  "text-align",
  "font-style",
  "font-weight",
  "text-decoration",
]);

const STRIP_TAGS = new Set([
  "script",
  "style",
  "link",
  "meta",
  "iframe",
  "object",
  "embed",
  "form",
  "input",
  "button",
  "textarea",
  "select",
  "noscript",
  "base",
]);

const BLOCK_TAGS = new Set(["P", "H1", "H2", "H3", "H4", "H5", "H6", "BLOCKQUOTE", "LI"]);

function normalizeZipPath(raw: string): string {
  const clean = raw.replace(/\\/g, "/").replace(/^\/+/, "");
  const parts = clean.split("/");
  const stack: string[] = [];
  for (const seg of parts) {
    if (!seg || seg === ".") continue;
    if (seg === "..") {
      stack.pop();
    } else {
      stack.push(seg);
    }
  }
  return stack.join("/");
}

function getDirName(filePath: string): string {
  const norm = normalizeZipPath(filePath);
  const idx = norm.lastIndexOf("/");
  return idx === -1 ? "" : norm.slice(0, idx + 1);
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function resolveRelativePath(baseDir: string, relativeHref: string): {
  path: string;
  fragment?: string;
} {
  const hashIdx = relativeHref.indexOf("#");
  const rawPathPart = hashIdx >= 0 ? relativeHref.slice(0, hashIdx) : relativeHref;
  const fragment = hashIdx >= 0 ? safeDecode(relativeHref.slice(hashIdx + 1)) : undefined;

  const queryIdx = rawPathPart.indexOf("?");
  const withoutQuery = queryIdx >= 0 ? rawPathPart.slice(0, queryIdx) : rawPathPart;
  const decoded = safeDecode(withoutQuery).trim();

  if (!decoded) {
    return { path: normalizeZipPath(baseDir), fragment };
  }
  if (decoded.startsWith("/")) {
    return { path: normalizeZipPath(decoded), fragment };
  }
  return {
    path: normalizeZipPath(`${baseDir}${decoded}`),
    fragment,
  };
}

class ZipFileIndex {
  private exact = new Map<string, JSZip.JSZipObject>();
  private lower = new Map<string, JSZip.JSZipObject>();

  constructor(zip: JSZip) {
    zip.forEach((relativePath, file) => {
      if (file.dir) return;
      const norm = normalizeZipPath(relativePath);
      this.exact.set(norm, file);
      this.lower.set(norm.toLowerCase(), file);
    });
  }

  get(path: string): JSZip.JSZipObject | undefined {
    const norm = normalizeZipPath(path);
    return this.exact.get(norm) ?? this.lower.get(norm.toLowerCase());
  }

  findFirst(predicate: (path: string) => boolean): string | null {
    for (const key of this.exact.keys()) {
      if (predicate(key)) return key;
    }
    return null;
  }

  allPaths(): string[] {
    return Array.from(this.exact.keys());
  }
}

function parseXmlDoc(xmlString: string): Document {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlString, "application/xml");
  if (doc.querySelector("parsererror")) {
    return parser.parseFromString(xmlString, "text/html");
  }
  return doc;
}

function parseHtmlDoc(htmlString: string): Document {
  const parser = new DOMParser();
  const xhtml = parser.parseFromString(htmlString, "application/xhtml+xml");
  if (!xhtml.querySelector("parsererror") && xhtml.body) {
    return xhtml;
  }
  return parser.parseFromString(htmlString, "text/html");
}

function getElementsByLocalName(root: Document | Element, localName: string): Element[] {
  const target = localName.toLowerCase();
  const all = root.getElementsByTagName("*");
  const result: Element[] = [];
  for (let i = 0; i < all.length; i++) {
    const el = all[i];
    if (el.localName.toLowerCase() === target || el.tagName.toLowerCase() === target) {
      result.push(el);
    }
  }
  return result;
}

function getFirstTextByLocalName(root: Document | Element, localName: string): string {
  const matches = getElementsByLocalName(root, localName);
  for (const el of matches) {
    const text = el.textContent?.trim();
    if (text) return text;
  }
  return "";
}

function stripHtmlTags(raw: string): string {
  if (!raw) return "";
  const doc = new DOMParser().parseFromString(raw, "text/html");
  return (doc.body?.textContent ?? raw).replace(/\s+/g, " ").trim();
}

function inferImageMimeType(path: string, fallback = "image/jpeg"): string {
  const lower = path.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".svg")) return "image/svg+xml";
  if (lower.endsWith(".avif")) return "image/avif";
  return fallback;
}

async function blobToThumbnailDataUrl(blob: Blob, mimeType: string): Promise<string> {
  const rawUrl = URL.createObjectURL(new Blob([blob], { type: mimeType }));
  try {
    // Skip canvas rasterization for SVG
    if (mimeType.includes("svg")) {
      return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(new Blob([blob], { type: mimeType }));
      });
    }

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = (err) => reject(err);
      image.src = rawUrl;
    });

    const maxWidth = 420;
    const scale = img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("No 2D context");
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL("image/jpeg", 0.84);
  } catch {
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(new Blob([blob], { type: mimeType }));
    });
  } finally {
    URL.revokeObjectURL(rawUrl);
  }
}

function sanitizeInlineStyle(styleValue: string): string {
  const kept: string[] = [];
  for (const decl of styleValue.split(";")) {
    const colon = decl.indexOf(":");
    if (colon === -1) continue;
    const prop = decl.slice(0, colon).trim().toLowerCase();
    const val = decl.slice(colon + 1).trim();
    if (ALLOWED_INLINE_STYLES.has(prop) && val) {
      kept.push(`${prop}: ${val}`);
    }
  }
  return kept.join("; ");
}

function sanitizeAndPrepareChapterHtml(
  doc: Document,
  chapterPath: string
): { html: string; text: string; extractedTitle: string } {
  const chapterDir = getDirName(chapterPath);
  const body = doc.body ?? doc.documentElement;
  if (!body) {
    return { html: "", text: "", extractedTitle: "" };
  }

  // Clone into an HTML container for clean manipulation
  const container = document.createElement("div");
  for (let i = 0; i < body.childNodes.length; i++) {
    container.appendChild(document.importNode(body.childNodes[i], true));
  }

  // Remove unsafe / layout-breaking tags
  STRIP_TAGS.forEach((tag) => {
    container.querySelectorAll(tag).forEach((el) => el.remove());
  });

  // Extract first heading before transforming
  let extractedTitle = "";
  const headingEl = container.querySelector("h1, h2, h3");
  if (headingEl?.textContent) {
    const candidate = headingEl.textContent.replace(/\s+/g, " ").trim();
    if (candidate.length > 0 && candidate.length <= 140) {
      extractedTitle = candidate;
    }
  }
  if (!extractedTitle) {
    const titleEl = doc.querySelector("title");
    const docTitle = titleEl?.textContent?.replace(/\s+/g, " ").trim() ?? "";
    if (
      docTitle &&
      !/^unknown$/i.test(docTitle) &&
      !/\.x?html?$/i.test(docTitle) &&
      docTitle.length <= 140
    ) {
      extractedTitle = docTitle;
    }
  }

  // Walk all elements to sanitize attributes, rewrite images & links
  const allElements = Array.from(container.querySelectorAll("*"));
  for (const el of allElements) {
    const attrs = Array.from(el.attributes);
    for (const attr of attrs) {
      const name = attr.name.toLowerCase();
      if (name.startsWith("on") || name === "srcset") {
        el.removeAttribute(attr.name);
        continue;
      }
      if (name === "style") {
        const cleanStyle = sanitizeInlineStyle(attr.value);
        if (cleanStyle) {
          el.setAttribute("style", cleanStyle);
        } else {
          el.removeAttribute("style");
        }
      }
    }

    const tag = el.tagName.toLowerCase();
    if (tag === "img") {
      const src = el.getAttribute("src");
      if (src) {
        if (/^data:image\//i.test(src)) {
          // Keep embedded data URIs directly
        } else if (!/^https?:\/\//i.test(src)) {
          const resolved = resolveRelativePath(chapterDir, src);
          el.setAttribute("data-epub-asset", resolved.path);
          el.removeAttribute("src");
        }
      }
      el.removeAttribute("width");
      el.removeAttribute("height");
      el.setAttribute("loading", "lazy");
    } else if (tag === "image") {
      // SVG <image href="..." /> or xlink:href
      const href =
        el.getAttribute("href") ??
        el.getAttribute("xlink:href") ??
        el.getAttributeNS("http://www.w3.org/1999/xlink", "href");
      if (href && !/^data:image\//i.test(href) && !/^https?:\/\//i.test(href)) {
        const resolved = resolveRelativePath(chapterDir, href);
        el.setAttribute("data-epub-asset", resolved.path);
        el.removeAttribute("href");
        el.removeAttribute("xlink:href");
      }
    } else if (tag === "a") {
      const href = el.getAttribute("href");
      if (href) {
        if (/^https?:\/\//i.test(href) || /^mailto:/i.test(href)) {
          el.setAttribute("target", "_blank");
          el.setAttribute("rel", "noopener noreferrer");
        } else if (!href.startsWith("javascript:")) {
          if (href.startsWith("#")) {
            el.setAttribute(
              "data-epub-href",
              `${normalizeZipPath(chapterPath)}${href}`
            );
          } else {
            const resolved = resolveRelativePath(chapterDir, href);
            const fullTarget = resolved.fragment
              ? `${resolved.path}#${resolved.fragment}`
              : resolved.path;
            el.setAttribute("data-epub-href", fullTarget);
          }
          el.removeAttribute("href");
        } else {
          el.removeAttribute("href");
        }
      }
    }
  }

  // If chapter has raw text directly inside <body> without <p> tags, wrap loose text blocks gently
  const hasBlockChildren = container.querySelector("p, h1, h2, h3, h4, blockquote, li, div");
  if (!hasBlockChildren && container.textContent?.trim()) {
    const lines = container.textContent.split(/\n{2,}/).filter((s) => s.trim());
    container.innerHTML = "";
    for (const line of lines) {
      const p = document.createElement("p");
      p.textContent = line.replace(/\s+/g, " ").trim();
      container.appendChild(p);
    }
  }

  // Index readable blocks sequentially for TTS & bookmarks
  let blockIdx = 0;
  const blockNodes = container.querySelectorAll(
    "p, h1, h2, h3, h4, h5, h6, blockquote, li"
  );
  blockNodes.forEach((node) => {
    const txt = node.textContent?.replace(/\s+/g, " ").trim() ?? "";
    if (!txt) return;
    // Avoid nesting blockIdx if a <li> contains <p>
    if (
      node.tagName === "LI" &&
      node.querySelector("p, h1, h2, h3, h4, blockquote")
    ) {
      return;
    }
    if (!BLOCK_TAGS.has(node.tagName)) return;
    node.setAttribute("data-block-idx", String(blockIdx++));
  });

  const plainText = (container.textContent ?? "")
    .replace(/\u00A0/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return {
    html: container.innerHTML,
    text: plainText,
    extractedTitle,
  };
}

function findBestChapterIndex(
  targetPath: string,
  pathToSpineIndex: Map<string, number>,
  lowerPathToSpineIndex: Map<string, number>
): number | null {
  const norm = normalizeZipPath(targetPath);
  if (pathToSpineIndex.has(norm)) {
    return pathToSpineIndex.get(norm)!;
  }
  const lowerMatch = lowerPathToSpineIndex.get(norm.toLowerCase());
  if (lowerMatch !== undefined) return lowerMatch;
  return null;
}

function parseNavXhtmlToc(
  navDoc: Document,
  navPath: string,
  pathToSpineIndex: Map<string, number>,
  lowerPathToSpineIndex: Map<string, number>
): TocItem[] {
  const navDir = getDirName(navPath);
  const navElements = Array.from(navDoc.querySelectorAll("nav"));

  const tocNav =
    navElements.find((nav) => {
      const epubType =
        nav.getAttribute("epub:type") ||
        nav.getAttributeNS("http://www.idpf.org/2007/ops", "type") ||
        nav.getAttribute("role") ||
        nav.className ||
        "";
      return /toc|doc-toc|table-of-contents/i.test(epubType);
    }) ?? navElements.find((nav) => Boolean(nav.querySelector("ol, ul")));

  if (!tocNav) return [];
  const rootList = tocNav.querySelector("ol, ul");
  if (!rootList) return [];

  let counter = 0;

  const walkList = (listEl: Element): TocItem[] => {
    const items: TocItem[] = [];
    const children = Array.from(listEl.children);

    for (const child of children) {
      if (child.tagName.toLowerCase() === "li") {
        const anchor = Array.from(child.children).find(
          (c) => c.tagName.toLowerCase() === "a" || c.tagName.toLowerCase() === "span"
        ) ?? child.querySelector("a");
        const nestedList = Array.from(child.children).find(
          (c) => c.tagName.toLowerCase() === "ol" || c.tagName.toLowerCase() === "ul"
        );

        const label = (anchor?.textContent ?? "").replace(/\s+/g, " ").trim();
        const href = anchor?.getAttribute("href") ?? "";
        const subItems = nestedList ? walkList(nestedList) : [];

        if (href) {
          const resolved = resolveRelativePath(navDir, href);
          const chIdx = findBestChapterIndex(
            resolved.path,
            pathToSpineIndex,
            lowerPathToSpineIndex
          );
          if (chIdx !== null) {
            items.push({
              id: `toc-${counter++}`,
              label: label || `Chương ${chIdx + 1}`,
              chapterIndex: chIdx,
              fragment: resolved.fragment,
              children: subItems,
            });
            continue;
          }
        }

        if (subItems.length > 0) {
          items.push({
            id: `toc-${counter++}`,
            label: label || subItems[0].label,
            chapterIndex: subItems[0].chapterIndex,
            children: subItems,
          });
        }
      } else if (child.tagName.toLowerCase() === "ol" || child.tagName.toLowerCase() === "ul") {
        items.push(...walkList(child));
      }
    }
    return items;
  };

  return walkList(rootList);
}

function parseNcxToc(
  ncxDoc: Document,
  ncxPath: string,
  pathToSpineIndex: Map<string, number>,
  lowerPathToSpineIndex: Map<string, number>
): TocItem[] {
  const ncxDir = getDirName(ncxPath);
  const navMap = getElementsByLocalName(ncxDoc, "navMap")[0];
  if (!navMap) return [];

  let counter = 0;

  const walkNavPoints = (parent: Element): TocItem[] => {
    const items: TocItem[] = [];
    const directChildren = Array.from(parent.children).filter(
      (el) => el.localName.toLowerCase() === "navpoint"
    );

    for (const np of directChildren) {
      const labelEl = Array.from(np.children).find(
        (el) => el.localName.toLowerCase() === "navlabel"
      );
      const labelText = labelEl?.textContent?.replace(/\s+/g, " ").trim() ?? "";
      const contentEl = Array.from(np.children).find(
        (el) => el.localName.toLowerCase() === "content"
      );
      const src = contentEl?.getAttribute("src") ?? "";
      const children = walkNavPoints(np);

      if (src) {
        const resolved = resolveRelativePath(ncxDir, src);
        const chIdx = findBestChapterIndex(
          resolved.path,
          pathToSpineIndex,
          lowerPathToSpineIndex
        );
        if (chIdx !== null) {
          items.push({
            id: `ncx-${counter++}`,
            label: labelText || `Chương ${chIdx + 1}`,
            chapterIndex: chIdx,
            fragment: resolved.fragment,
            children,
          });
          continue;
        }
      }

      if (children.length > 0) {
        items.push({
          id: `ncx-${counter++}`,
          label: labelText || children[0].label,
          chapterIndex: children[0].chapterIndex,
          children,
        });
      }
    }
    return items;
  };

  return walkNavPoints(navMap);
}

function flattenTocLabels(toc: TocItem[]): Map<number, string> {
  const map = new Map<number, string>();
  const walk = (items: TocItem[]) => {
    for (const item of items) {
      if (!map.has(item.chapterIndex) && item.label) {
        map.set(item.chapterIndex, item.label);
      }
      if (item.children.length > 0) walk(item.children);
    }
  };
  walk(toc);
  return map;
}

export async function parseEpubFile(file: File): Promise<ParsedEpubResult> {
  const zip = await JSZip.loadAsync(file);
  const index = new ZipFileIndex(zip);

  // 1. Locate OPF package path via META-INF/container.xml or .opf fallback
  let opfPath: string | null = null;
  const containerObj = index.get("META-INF/container.xml");
  if (containerObj) {
    const containerXml = await containerObj.async("text");
    const containerDoc = parseXmlDoc(containerXml);
    const rootfiles = getElementsByLocalName(containerDoc, "rootfile");
    const preferred =
      rootfiles.find(
        (el) => el.getAttribute("media-type") === "application/oebps-package+xml"
      ) ?? rootfiles[0];
    const fullPath = preferred?.getAttribute("full-path");
    if (fullPath) {
      opfPath = normalizeZipPath(fullPath);
    }
  }

  if (!opfPath || !index.get(opfPath)) {
    opfPath = index.findFirst((p) => p.toLowerCase().endsWith(".opf"));
  }
  if (!opfPath) {
    throw new Error("Không tìm thấy tệp cấu trúc OPF hợp lệ trong file EPUB.");
  }

  const opfObj = index.get(opfPath);
  if (!opfObj) {
    throw new Error(`Không thể đọc tệp OPF tại đường dẫn: ${opfPath}`);
  }

  const opfXml = await opfObj.async("text");
  const opfDoc = parseXmlDoc(opfXml);
  const opfDir = getDirName(opfPath);

  // 2. Metadata
  const fallbackTitle = file.name.replace(/\.epub$/i, "").replace(/[_-]+/g, " ").trim();
  const title = getFirstTextByLocalName(opfDoc, "title") || fallbackTitle || "Truyện chưa đặt tên";
  const author = getFirstTextByLocalName(opfDoc, "creator") || "Khuyết danh";
  const rawDesc = getFirstTextByLocalName(opfDoc, "description");
  const description = stripHtmlTags(rawDesc);
  const language = getFirstTextByLocalName(opfDoc, "language") || "vi";
  const publisher = getFirstTextByLocalName(opfDoc, "publisher") || "";

  // 3. Manifest
  const manifestById = new Map<string, ManifestItem>();
  const manifestItems = getElementsByLocalName(opfDoc, "item");
  for (const el of manifestItems) {
    const id = el.getAttribute("id") ?? "";
    const rawHref = el.getAttribute("href") ?? "";
    if (!id || !rawHref) continue;
    const mediaType = el.getAttribute("media-type") ?? "";
    const properties = el.getAttribute("properties") ?? "";
    const resolved = resolveRelativePath(opfDir, rawHref);
    manifestById.set(id, {
      id,
      href: resolved.path,
      rawHref,
      mediaType,
      properties,
    });
  }

  // 4. Spine
  const spineEl = getElementsByLocalName(opfDoc, "spine")[0];
  const itemrefs = spineEl ? getElementsByLocalName(spineEl, "itemref") : [];
  let linearSpineItems: ManifestItem[] = [];
  const allSpineItems: ManifestItem[] = [];

  for (const ref of itemrefs) {
    const idref = ref.getAttribute("idref") ?? "";
    const linear = ref.getAttribute("linear") ?? "yes";
    const item = manifestById.get(idref);
    if (!item) continue;
    allSpineItems.push(item);
    if (linear.toLowerCase() !== "no") {
      linearSpineItems.push(item);
    }
  }

  if (linearSpineItems.length === 0) {
    linearSpineItems = allSpineItems;
  }
  if (linearSpineItems.length === 0) {
    // Ultimate fallback: all xhtml/html files sorted alphabetically
    const htmlPaths = index
      .allPaths()
      .filter((p) => /\.(xhtml|html|htm)$/i.test(p) && !/nav\.xhtml$/i.test(p))
      .sort();
    linearSpineItems = htmlPaths.map((p, i) => ({
      id: `fallback-${i}`,
      href: p,
      rawHref: p,
      mediaType: "application/xhtml+xml",
      properties: "",
    }));
  }

  const bookId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `book-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

  // 5. Extract image assets
  const assets: StoredAsset[] = [];
  for (const item of manifestById.values()) {
    if (item.mediaType.startsWith("image/") || /\.(png|jpe?g|webp|gif|svg|avif)$/i.test(item.href)) {
      const zipFile = index.get(item.href);
      if (!zipFile) continue;
      const blob = await zipFile.async("blob");
      const mimeType = item.mediaType || inferImageMimeType(item.href);
      assets.push({
        id: `${bookId}::${item.href}`,
        bookId,
        path: item.href,
        mimeType,
        blob: new Blob([blob], { type: mimeType }),
      });
    }
  }

  // 6. Detect cover image
  let coverDataUrl: string | null = null;
  let coverCandidate: ManifestItem | undefined;

  for (const item of manifestById.values()) {
    if (/\bcover-image\b/i.test(item.properties)) {
      coverCandidate = item;
      break;
    }
  }

  if (!coverCandidate) {
    const metas = getElementsByLocalName(opfDoc, "meta");
    const coverMeta = metas.find(
      (m) => m.getAttribute("name")?.toLowerCase() === "cover"
    );
    const coverId = coverMeta?.getAttribute("content");
    if (coverId && manifestById.has(coverId)) {
      coverCandidate = manifestById.get(coverId);
    }
  }

  if (!coverCandidate) {
    for (const item of manifestById.values()) {
      if (
        (item.mediaType.startsWith("image/") || /\.(png|jpe?g|webp)$/i.test(item.href)) &&
        (/cover/i.test(item.id) || /cover/i.test(item.href))
      ) {
        coverCandidate = item;
        break;
      }
    }
  }

  if (coverCandidate) {
    const coverObj = index.get(coverCandidate.href);
    if (coverObj) {
      const blob = await coverObj.async("blob");
      const mime = coverCandidate.mediaType || inferImageMimeType(coverCandidate.href);
      coverDataUrl = await blobToThumbnailDataUrl(blob, mime);
    }
  }

  // 7. Parse Spine Chapters
  const chapters: StoredChapter[] = [];
  const pathToSpineIndex = new Map<string, number>();
  const lowerPathToSpineIndex = new Map<string, number>();

  for (const item of linearSpineItems) {
    const fileObj = index.get(item.href);
    if (!fileObj) continue;

    const rawHtml = await fileObj.async("text");
    const doc = parseHtmlDoc(rawHtml);
    const prepared = sanitizeAndPrepareChapterHtml(doc, item.href);

    // Keep chapter even if image-only (e.g. cover/illustrations), skip totally empty stubs except if spine has few items
    const hasImage = /<img|<image/i.test(prepared.html);
    if (!prepared.text && !hasImage && linearSpineItems.length > 3) {
      continue;
    }

    const chIdx = chapters.length;
    pathToSpineIndex.set(normalizeZipPath(item.href), chIdx);
    lowerPathToSpineIndex.set(normalizeZipPath(item.href).toLowerCase(), chIdx);

    const wc = countWords(prepared.text);
    chapters.push({
      id: `${bookId}::${chIdx}`,
      bookId,
      chapterIndex: chIdx,
      href: item.href,
      title: prepared.extractedTitle || `Chương ${chIdx + 1}`,
      html: prepared.html,
      text: prepared.text,
      wordCount: wc,
    });
  }

  if (chapters.length === 0) {
    throw new Error("File EPUB không chứa nội dung chương truyện đọc được.");
  }

  // 8. Parse Table of Contents (EPUB 3 nav.xhtml -> EPUB 2 toc.ncx -> spine fallback)
  let toc: TocItem[] = [];

  const navItem = Array.from(manifestById.values()).find((item) =>
    /\bnav\b/i.test(item.properties)
  );
  if (navItem) {
    const navObj = index.get(navItem.href);
    if (navObj) {
      const navHtml = await navObj.async("text");
      const navDoc = parseHtmlDoc(navHtml);
      toc = parseNavXhtmlToc(
        navDoc,
        navItem.href,
        pathToSpineIndex,
        lowerPathToSpineIndex
      );
    }
  }

  if (toc.length === 0) {
    const tocId = spineEl?.getAttribute("toc");
    const ncxItem =
      (tocId ? manifestById.get(tocId) : undefined) ??
      Array.from(manifestById.values()).find(
        (item) =>
          item.mediaType === "application/x-dtbncx+xml" ||
          item.href.toLowerCase().endsWith(".ncx")
      );
    if (ncxItem) {
      const ncxObj = index.get(ncxItem.href);
      if (ncxObj) {
        const ncxXml = await ncxObj.async("text");
        const ncxDoc = parseXmlDoc(ncxXml);
        toc = parseNcxToc(
          ncxDoc,
          ncxItem.href,
          pathToSpineIndex,
          lowerPathToSpineIndex
        );
      }
    }
  }

  if (toc.length === 0) {
    toc = chapters.map((ch) => ({
      id: `spine-toc-${ch.chapterIndex}`,
      label: ch.title,
      chapterIndex: ch.chapterIndex,
      children: [],
    }));
  } else {
    // Enrich generic chapter titles with authoritative TOC labels
    const tocLabels = flattenTocLabels(toc);
    for (const ch of chapters) {
      const tocLabel = tocLabels.get(ch.chapterIndex);
      if (tocLabel && /^Chương \d+$/.test(ch.title)) {
        ch.title = tocLabel;
      }
    }
  }

  // Fallback cover from first asset if no explicit cover was found and first chapter has image
  if (!coverDataUrl && assets.length > 0) {
    const firstMatch = chapters[0]?.html.match(/data-epub-asset="([^"]+)"/);
    if (firstMatch) {
      const firstAsset = assets.find((a) => a.path === firstMatch[1]);
      if (firstAsset) {
        coverDataUrl = await blobToThumbnailDataUrl(
          firstAsset.blob,
          firstAsset.mimeType
        );
      }
    }
  }

  const chapterSummaries: ChapterSummary[] = chapters.map((ch) => ({
    index: ch.chapterIndex,
    id: ch.id,
    href: ch.href,
    title: ch.title,
    wordCount: ch.wordCount,
  }));

  const totalWords = chapters.reduce((sum, ch) => sum + ch.wordCount, 0);

  const meta: BookMeta = {
    id: bookId,
    title,
    author,
    description,
    language,
    publisher,
    coverDataUrl,
    chapterCount: chapters.length,
    totalWords,
    toc,
    chapters: chapterSummaries,
    readingStatus: "unread",
    isFavorite: false,
    tags: [],
    addedAt: Date.now(),
    lastReadAt: null,
    fileSize: file.size,
    fileName: file.name,
  };

  return { meta, chapters, assets };
}
