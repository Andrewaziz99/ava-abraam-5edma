import { describe, expect, it } from "vitest";
import {
  CONTENT_HEIGHT_PX,
  MAX_CANVAS_AREA,
  PAGE_HEIGHT_PX,
  PAGE_WIDTH_PX,
  chooseCanvasScale,
  chooseDelivery,
  chooseExportStrategy,
  chunkByHeight,
  pdfFileName,
} from "@/lib/pdf-export";

describe("chooseExportStrategy", () => {
  it("keeps window.print() on desktop and Android browsers", () => {
    expect(chooseExportStrategy({ ios: false, standalone: false })).toBe("print");
  });
  it("builds a PDF on iOS/iPadOS in the browser", () => {
    expect(chooseExportStrategy({ ios: true, standalone: false })).toBe("client-pdf");
  });
  it("builds a PDF in an installed app (print is a no-op there)", () => {
    expect(chooseExportStrategy({ ios: false, standalone: true })).toBe("client-pdf");
    expect(chooseExportStrategy({ ios: true, standalone: true })).toBe("client-pdf");
  });
});

describe("chooseDelivery", () => {
  it("shares when the browser can share files", () => {
    expect(chooseDelivery({ canShareFiles: true })).toBe("share");
  });
  it("downloads otherwise", () => {
    expect(chooseDelivery({ canShareFiles: false })).toBe("download");
  });
});

describe("pdfFileName", () => {
  it("builds 5edma-<class>-<from>-<to>.pdf", () => {
    expect(pdfFileName("Grade 5", "2026-11-01", "2026-11-30")).toBe("5edma-Grade 5-2026-11-01-2026-11-30.pdf");
  });
  it("keeps Arabic names", () => {
    expect(pdfFileName("أسرة مارمرقس", "2026-11-01", "2026-11-30")).toBe("5edma-أسرة مارمرقس-2026-11-01-2026-11-30.pdf");
  });
  it("replaces illegal characters", () => {
    expect(pdfFileName('a/b\\c:d*e?f"g<h>i|j', "2026-01-01", "2026-01-02")).toBe("5edma-a-b-c-d-e-f-g-h-i-j-2026-01-01-2026-01-02.pdf");
  });
  it("removes control and bidi characters and collapses whitespace", () => {
    expect(pdfFileName("a‮b\u0007  c\n d", "2026-01-01", "2026-01-02")).toBe("5edma-a-b- c- d-2026-01-01-2026-01-02.pdf");
  });
  it("falls back when nothing usable is left", () => {
    expect(pdfFileName("  ...  ", "2026-01-01", "2026-01-02")).toBe("5edma-class-2026-01-01-2026-01-02.pdf");
    expect(pdfFileName("", "2026-01-01", "2026-01-02")).toBe("5edma-class-2026-01-01-2026-01-02.pdf");
  });
  it("never ends the class part with a dot or dash", () => {
    expect(pdfFileName("Class.", "2026-01-01", "2026-01-02")).toBe("5edma-Class-2026-01-01-2026-01-02.pdf");
  });
  it("limits a very long name without splitting a character", () => {
    const name = pdfFileName("😀".repeat(100), "2026-01-01", "2026-01-02");
    expect(Array.from(name.slice("5edma-".length, name.indexOf("-2026-01-01"))).length).toBe(60);
  });
});

describe("chunkByHeight", () => {
  it("returns one empty page when there are no rows (the header is still shown)", () => {
    expect(chunkByHeight([], 500, 900)).toEqual([{ start: 0, end: 0 }]);
  });
  it("keeps everything on one page when it fits", () => {
    expect(chunkByHeight([100, 100, 100], 300, 900)).toEqual([{ start: 0, end: 3 }]);
  });
  it("never cuts a row: the row that does not fit starts the next page", () => {
    expect(chunkByHeight([100, 100, 101], 300, 900)).toEqual([
      { start: 0, end: 2 },
      { start: 2, end: 3 },
    ]);
  });
  it("uses the smaller first-page capacity, then the normal one", () => {
    const heights = Array.from({ length: 10 }, () => 100);
    expect(chunkByHeight(heights, 300, 500)).toEqual([
      { start: 0, end: 3 },
      { start: 3, end: 8 },
      { start: 8, end: 10 },
    ]);
  });
  it("covers every row exactly once, in order (60 rows)", () => {
    const heights = Array.from({ length: 60 }, (_, i) => 30 + (i % 4) * 20);
    const pages = chunkByHeight(heights, CONTENT_HEIGHT_PX - 200, CONTENT_HEIGHT_PX - 40);
    expect(pages[0].start).toBe(0);
    expect(pages[pages.length - 1].end).toBe(60);
    pages.forEach((p, i) => {
      expect(p.end).toBeGreaterThan(p.start);
      if (i > 0) expect(p.start).toBe(pages[i - 1].end);
      const sum = heights.slice(p.start, p.end).reduce((a, b) => a + b, 0);
      expect(sum).toBeLessThanOrEqual(i === 0 ? CONTENT_HEIGHT_PX - 200 : CONTENT_HEIGHT_PX - 40);
    });
  });
  it("gives an oversized row its own page instead of looping forever", () => {
    expect(chunkByHeight([2000, 50], 500, 900)).toEqual([
      { start: 0, end: 1 },
      { start: 1, end: 2 },
    ]);
  });
  it("treats bad heights as zero", () => {
    expect(chunkByHeight([Number.NaN, -5, 100], 100, 100)).toEqual([{ start: 0, end: 3 }]);
  });
});

describe("chooseCanvasScale", () => {
  it("caps the scale at 2 for an A4 page", () => {
    expect(chooseCanvasScale(PAGE_WIDTH_PX, PAGE_HEIGHT_PX)).toBe(2);
  });
  it("keeps the page canvas under the iOS area limit", () => {
    const s = chooseCanvasScale(PAGE_WIDTH_PX, PAGE_HEIGHT_PX);
    expect(PAGE_WIDTH_PX * s * (PAGE_HEIGHT_PX * s)).toBeLessThanOrEqual(MAX_CANVAS_AREA);
  });
  it("lowers the scale for a huge canvas", () => {
    const s = chooseCanvasScale(4000, 4000);
    expect(s).toBeLessThan(1);
    expect(4000 * s * (4000 * s)).toBeLessThanOrEqual(MAX_CANVAS_AREA + 1);
  });
  it("is 1 for invalid sizes", () => {
    expect(chooseCanvasScale(0, 100)).toBe(1);
  });
});
