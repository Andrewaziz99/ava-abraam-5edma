// Browser-only part of the PDF export (BUG-013). Never import this file statically: the dashboard loads it with
// `import()` on click, and it loads html2canvas and jspdf the same way, so none of it is in the initial bundle.
//
// Approach: the report is laid out as real HTML in an off-screen A4-sized element (so the browser shapes the Arabic
// text with the Cairo font), each page is rasterised by html2canvas, and jsPDF puts one image per A4 page.
// jsPDF's own text API is NOT used (it cannot shape Arabic).

import {
  CONTENT_HEIGHT_PX,
  PAGE_HEIGHT_PX,
  PAGE_MARGIN_PX,
  PAGE_WIDTH_PX,
  chooseCanvasScale,
  chooseDelivery,
  chunkByHeight,
  type DeliveryResult,
  type PdfReport,
} from "./pdf-export";

type Row = PdfReport["rows"][number];

const FONT = 'var(--font-cairo), "Cairo", ui-sans-serif, system-ui, sans-serif';
/** Slack so a measured page never ends up a few pixels too tall after the split. */
const SAFETY_PX = 8;
const RULE = "1px solid #888";

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  style: Partial<CSSStyleDeclaration> = {},
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  Object.assign(node.style, style);
  // textContent only: member and class names are user data and must never be parsed as HTML.
  if (text !== undefined) node.textContent = text;
  return node;
}

/** `label: <bdi>value</bdi>` so a name in the other script cannot reorder the label. */
function labelled(label: string, value: string): Node[] {
  return [
    document.createTextNode(`${label}: `),
    el("bdi", { fontWeight: "600" }, value),
  ];
}

function line(...parts: Node[][]): HTMLElement {
  const p = el("p", { margin: "0", fontSize: "14.7px", lineHeight: "1.7", overflowWrap: "anywhere" });
  parts.forEach((nodes, i) => {
    if (i > 0) p.appendChild(document.createTextNode("    "));
    nodes.forEach((n) => p.appendChild(n));
  });
  return p;
}

type BuiltPage = { page: HTMLElement; header: HTMLElement | null; head: HTMLElement; body: HTMLElement };

function buildPage(report: PdfReport, rows: readonly Row[], opts: { withHeader: boolean; fixedHeight: boolean }): BuiltPage {
  const page = el("div", {
    boxSizing: "border-box",
    width: `${PAGE_WIDTH_PX}px`,
    padding: `${PAGE_MARGIN_PX}px`,
    background: "#ffffff",
    color: "#000000",
    fontFamily: FONT,
    fontSize: "14px",
    lineHeight: "1.6",
    overflow: "hidden",
  });
  if (opts.fixedHeight) page.style.height = `${PAGE_HEIGHT_PX}px`;
  page.dir = report.dir;
  page.lang = report.lang;

  let header: HTMLElement | null = null;
  if (opts.withHeader) {
    header = el("div", { borderBottom: "1px solid #000", paddingBottom: "10px", marginBottom: "14px" });
    header.appendChild(el("p", { margin: "0", fontSize: "21.3px", fontWeight: "700", lineHeight: "1.5" }, report.labels.title));
    header.appendChild(
      line(labelled(report.labels.classLabel, report.className), labelled(report.labels.categoryLabel, report.categories)),
    );
    header.appendChild(line(labelled(report.labels.periodLabel, report.period)));
    header.appendChild(
      line(labelled(report.labels.printedOnLabel, report.printedOn), [document.createTextNode(report.labels.sessions)]),
    );
    page.appendChild(header);
  }

  // Separate borders + horizontal rules only: every row has an exact height, so the measured heights add up.
  const table = el("table", {
    width: "100%",
    tableLayout: "fixed",
    borderCollapse: "separate",
    borderSpacing: "0",
  });
  const cols = [null, "90px", "90px", "120px"];
  const colgroup = el("colgroup");
  cols.forEach((w) => colgroup.appendChild(el("col", w ? { width: w } : {})));
  table.appendChild(colgroup);

  const cell = (tag: "th" | "td", text: string, align: "start" | "end", bold: boolean) =>
    el(
      tag,
      {
        padding: "6px 8px",
        textAlign: align,
        fontWeight: bold ? "700" : "400",
        borderBottom: RULE,
        verticalAlign: "top",
        overflowWrap: "anywhere",
        wordBreak: "break-word",
        fontVariantNumeric: "tabular-nums",
      },
      text,
    );

  const head = el("thead");
  const headRow = el("tr");
  const nameTh = cell("th", report.labels.colName, "start", true);
  const heads = [
    nameTh,
    cell("th", report.labels.colPresent, "end", true),
    cell("th", report.labels.colAbsent, "end", true),
    cell("th", report.labels.colPct, "end", true),
  ];
  heads.forEach((th) => {
    th.style.borderTop = RULE;
    th.style.borderBottom = "1px solid #000";
    headRow.appendChild(th);
  });
  head.appendChild(headRow);
  table.appendChild(head);

  const body = el("tbody");
  for (const r of rows) {
    const tr = el("tr");
    const nameTd = cell("td", r.name, "start", false);
    nameTd.setAttribute("dir", "auto"); // each name follows its own script, like the on-screen table
    tr.appendChild(nameTd);
    tr.appendChild(cell("td", r.present, "end", false));
    tr.appendChild(cell("td", r.absent, "end", false));
    tr.appendChild(cell("td", r.pct, "end", true));
    body.appendChild(tr);
  }
  table.appendChild(body);
  page.appendChild(table);

  return { page, header, head, body };
}

/** Lays the report out, splits it at row boundaries, rasterises one page at a time and returns the PDF file. */
export async function buildReportPdf(report: PdfReport): Promise<File> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas"), import("jspdf")]);

  // Off-screen, not display:none (it must be laid out). The clone html2canvas renders is moved back to 0,0 below.
  const host = el("div", {
    position: "fixed",
    top: "0",
    left: "-10000px",
    width: `${PAGE_WIDTH_PX}px`,
    pointerEvents: "none",
  });
  host.setAttribute("aria-hidden", "true");
  document.body.appendChild(host);

  try {
    // 1. Measure the real row heights with the real font, then decide the page breaks.
    const probe = buildPage(report, report.rows, { withHeader: true, fixedHeight: false });
    host.appendChild(probe.page);
    void host.offsetHeight; // force layout so the font files start loading
    if (document.fonts?.ready) await document.fonts.ready;

    const headTop = probe.head.getBoundingClientRect().top;
    const headerHeight = probe.header ? headTop - probe.header.getBoundingClientRect().top : 0;
    const headHeight = probe.head.getBoundingClientRect().height;
    const heights = Array.from(probe.body.children).map((tr) => tr.getBoundingClientRect().height);
    host.removeChild(probe.page);

    const firstCapacity = CONTENT_HEIGHT_PX - headerHeight - headHeight - SAFETY_PX;
    const nextCapacity = CONTENT_HEIGHT_PX - headHeight - SAFETY_PX;
    const ranges = chunkByHeight(heights, firstCapacity, nextCapacity);

    // 2. One canvas per page, released before the next one (iOS Safari memory).
    const scale = chooseCanvasScale(PAGE_WIDTH_PX, PAGE_HEIGHT_PX);
    const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
    pdf.setProperties({ title: report.fileName.replace(/\.pdf$/i, ""), creator: "5edma" });

    for (let i = 0; i < ranges.length; i++) {
      const { start, end } = ranges[i];
      const built = buildPage(report, report.rows.slice(start, end), { withHeader: i === 0, fixedHeight: true });
      host.appendChild(built.page);
      try {
        const canvas = await html2canvas(built.page, {
          scale,
          backgroundColor: "#ffffff",
          width: PAGE_WIDTH_PX,
          height: PAGE_HEIGHT_PX,
          windowWidth: PAGE_WIDTH_PX,
          windowHeight: PAGE_HEIGHT_PX,
          scrollX: 0,
          scrollY: 0,
          logging: false,
          onclone: (_doc, cloned) => {
            // The host sits at left:-10000px; bring the cloned copy into view so it is not clipped.
            if (cloned.parentElement) cloned.parentElement.style.left = "0px";
          },
        });
        const image = canvas.toDataURL("image/jpeg", 0.92);
        canvas.width = 0;
        canvas.height = 0;
        if (i > 0) pdf.addPage("a4", "portrait");
        pdf.addImage(image, "JPEG", 0, 0, 210, 297, undefined, "FAST");
      } finally {
        host.removeChild(built.page);
      }
    }

    const blob = pdf.output("blob");
    return new File([blob], report.fileName, { type: "application/pdf" });
  } finally {
    host.remove();
  }
}

function canShareFile(file: File): boolean {
  if (typeof navigator === "undefined") return false;
  if (typeof navigator.share !== "function" || typeof navigator.canShare !== "function") return false;
  try {
    return navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  // Long enough for the browser (or iOS Files/Preview) to read the blob, then the URL is released.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  const a = document.createElement("a");
  if ("download" in a) {
    a.href = url;
    a.download = file.name;
    a.rel = "noopener";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    a.remove();
  } else {
    window.open(url, "_blank");
  }
}

/**
 * Hands the file to the user: share sheet when the browser can share files, else a download.
 * Call it straight from a click handler when `fromGesture` is true (Safari only allows share() with a fresh tap).
 * "needs-gesture" means the share was refused because the tap that started the export is too old: show a
 * "Save PDF" button and call this again from its click.
 */
export async function deliverPdf(file: File, opts: { fromGesture: boolean }): Promise<DeliveryResult> {
  if (chooseDelivery({ canShareFiles: canShareFile(file) }) === "share") {
    try {
      await navigator.share({ files: [file] });
      return "shared";
    } catch (error) {
      const name = error instanceof Error ? error.name : "";
      if (name === "AbortError") return "cancelled";
      if (name === "NotAllowedError" && !opts.fromGesture) return "needs-gesture";
      // Any other failure: fall back to a download below.
    }
  }
  downloadFile(file);
  return "downloaded";
}
