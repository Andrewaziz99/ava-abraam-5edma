// Pure helpers for the dashboard "Export PDF" button (BUG-013, REQ-027/US-013). No globals, no DOM:
// callers pass the inputs in. The browser-only code lives in pdf-export-client.ts (loaded on click).

/** A4 portrait at 96 dpi (CSS px). The report is laid out at this size and rasterised one page at a time. */
export const PAGE_WIDTH_PX = 794;
export const PAGE_HEIGHT_PX = 1123;
/** 15 mm margin (design-spec SCR-006) = 56.69 px, rounded. */
export const PAGE_MARGIN_PX = 57;
/** Printable area inside the margins. */
export const CONTENT_WIDTH_PX = PAGE_WIDTH_PX - 2 * PAGE_MARGIN_PX;
export const CONTENT_HEIGHT_PX = PAGE_HEIGHT_PX - 2 * PAGE_MARGIN_PX;

/** Highest raster scale (2 = 1588 x 2246 px per page, about 3.6 M px). */
export const MAX_CANVAS_SCALE = 2;
/** iOS Safari refuses canvases over about 16.7 M px; stay well under it. */
export const MAX_CANVAS_AREA = 12_000_000;

export type ExportStrategy = "print" | "client-pdf";
export type DeliveryMethod = "share" | "download";

/**
 * Desktop and Android keep window.print() (real text PDFs). iOS/iPadOS cannot save a PDF from the print
 * preview in an obvious way, and window.print() is a no-op in an installed (standalone) PWA, so those
 * cases build a PDF file in the browser instead.
 */
export function chooseExportStrategy(input: { ios: boolean; standalone: boolean }): ExportStrategy {
  return input.ios || input.standalone ? "client-pdf" : "print";
}

/** Share sheet (Save to Files, AirDrop, ...) when the browser can share this file, else a plain download. */
export function chooseDelivery(input: { canShareFiles: boolean }): DeliveryMethod {
  return input.canShareFiles ? "share" : "download";
}

// Characters Windows/macOS/Linux/Android refuse in file names, control characters and bidi marks.
// eslint-disable-next-line no-control-regex
const ILLEGAL = /[\\/:*?"<>|\u0000-\u001f\u007f‎‏‪-‮⁦-⁩]+/g;
const MAX_CLASS_PART = 60;

/** `5edma-<class>-<from>-<to>.pdf` with illegal characters replaced by "-" and a bounded class part. */
export function pdfFileName(className: string, from: string, to: string): string {
  let part = className.replace(ILLEGAL, "-").replace(/\s+/g, " ").trim();
  part = Array.from(part).slice(0, MAX_CLASS_PART).join("").trim();
  // No leading/trailing dots or dashes (a trailing dot is invalid on Windows, a leading one hides the file).
  part = part.replace(/^[.\-\s]+|[.\-\s]+$/g, "");
  if (part === "") part = "class";
  return `5edma-${part}-${from}-${to}.pdf`;
}

export type PageRange = { start: number; end: number };

/**
 * Splits rows into pages without cutting a row. `heights[i]` is the measured height of row i (px).
 * The first page has less room (it carries the report header); a row that is taller than a whole page
 * still gets a page of its own so the loop always ends. Always returns at least one page (the header
 * is shown even when there are no rows). Ranges are [start, end) over the row index.
 */
export function chunkByHeight(heights: readonly number[], firstCapacity: number, nextCapacity: number): PageRange[] {
  const pages: PageRange[] = [];
  let start = 0;
  let capacity = firstCapacity;
  let used = 0;
  for (let i = 0; i < heights.length; i++) {
    const h = Number.isFinite(heights[i]) && heights[i] > 0 ? heights[i] : 0;
    if (i > start && used + h > capacity) {
      pages.push({ start, end: i });
      start = i;
      capacity = nextCapacity;
      used = 0;
    }
    used += h;
  }
  pages.push({ start, end: heights.length });
  return pages;
}

/** Raster scale for a page canvas: at most `maxScale`, and never more than `maxArea` pixels in total. */
export function chooseCanvasScale(
  width: number,
  height: number,
  maxScale: number = MAX_CANVAS_SCALE,
  maxArea: number = MAX_CANVAS_AREA,
): number {
  if (!(width > 0) || !(height > 0)) return 1;
  const byArea = Math.sqrt(maxArea / (width * height));
  return Math.max(0.5, Math.min(maxScale, byArea));
}

/** Everything the off-screen report needs, already translated and formatted by the page. */
export type PdfReport = {
  dir: "rtl" | "ltr";
  lang: string;
  fileName: string;
  labels: {
    title: string;
    classLabel: string;
    categoryLabel: string;
    periodLabel: string;
    printedOnLabel: string;
    sessions: string;
    colName: string;
    colPresent: string;
    colAbsent: string;
    colPct: string;
  };
  className: string;
  categories: string;
  period: string;
  printedOn: string;
  rows: { name: string; present: string; absent: string; pct: string }[];
};

export type DeliveryResult = "shared" | "cancelled" | "downloaded" | "needs-gesture";
