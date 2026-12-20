import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from "pdf-lib";
import type { SearchMatch } from "@/lib/excel-search";

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 40;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const LABEL_WIDTH = 140;
const LINE_GAP = 4;
const SECTION_GAP = 16;

type PdfWriter = {
  doc: PDFDocument;
  page: PDFPage;
  font: PDFFont;
  boldFont: PDFFont;
  y: number;
};

function toPdfText(text: string): string {
  return text.replace(/[^\t\n\r\x20-\x7E\xA0-\xFF]/g, "?");
}

function wrapText(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
): string[] {
  const paragraphs = toPdfText(text).replace(/\r\n/g, "\n").split("\n");
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    if (paragraph === "") {
      lines.push("");
      continue;
    }

    const words = paragraph.split(/\s+/);
    let current = "";

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;

      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        current = candidate;
        continue;
      }

      if (current) {
        lines.push(current);
      }

      if (font.widthOfTextAtSize(word, size) <= maxWidth) {
        current = word;
        continue;
      }

      let chunk = "";
      for (const character of word) {
        const next = `${chunk}${character}`;
        if (font.widthOfTextAtSize(next, size) <= maxWidth) {
          chunk = next;
        } else {
          if (chunk) {
            lines.push(chunk);
          }
          chunk = character;
        }
      }
      current = chunk;
    }

    if (current) {
      lines.push(current);
    }
  }

  return lines.length > 0 ? lines : [""];
}

function addPage(writer: PdfWriter) {
  writer.page = writer.doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  writer.y = PAGE_HEIGHT - MARGIN;
}

function ensureSpace(writer: PdfWriter, height: number) {
  if (writer.y - height < MARGIN) {
    addPage(writer);
  }
}

function drawLines(
  writer: PdfWriter,
  lines: string[],
  options: {
    font: PDFFont;
    size: number;
    x?: number;
    color?: ReturnType<typeof rgb>;
  },
) {
  const x = options.x ?? MARGIN;
  const lineHeight = options.size + LINE_GAP;

  for (const line of lines) {
    ensureSpace(writer, lineHeight);
    writer.page.drawText(line, {
      x,
      y: writer.y - options.size,
      size: options.size,
      font: options.font,
      color: options.color ?? rgb(0.09, 0.09, 0.09),
    });
    writer.y -= lineHeight;
  }
}

function drawMatch(writer: PdfWriter, match: SearchMatch) {
  const heading = `${match.file} · ${match.sheet} · row ${match.rowNumber}`;
  const headingLines = wrapText(heading, writer.boldFont, 11, CONTENT_WIDTH);
  const fields = match.fields.filter((field) => field.value !== "");

  ensureSpace(writer, 28);
  drawLines(writer, headingLines, {
    font: writer.boldFont,
    size: 11,
  });
  writer.y -= 4;

  for (const field of fields) {
    const headerLines = wrapText(field.header, writer.boldFont, 9, LABEL_WIDTH - 8);
    const valueLines = wrapText(
      field.value,
      writer.font,
      9,
      CONTENT_WIDTH - LABEL_WIDTH,
    );
    const lineHeight = 9 + LINE_GAP;
    const rowLineCount = Math.max(headerLines.length, valueLines.length);
    const rowHeight = rowLineCount * lineHeight;

    if (rowHeight < PAGE_HEIGHT - MARGIN * 2) {
      ensureSpace(writer, rowHeight);
    }

    for (let index = 0; index < rowLineCount; index += 1) {
      ensureSpace(writer, lineHeight);
      const headerLine = headerLines[index];
      const valueLine = valueLines[index];

      if (headerLine) {
        writer.page.drawText(headerLine, {
          x: MARGIN,
          y: writer.y - 9,
          size: 9,
          font: writer.boldFont,
          color: rgb(0.35, 0.35, 0.35),
        });
      }

      if (valueLine) {
        writer.page.drawText(valueLine, {
          x: MARGIN + LABEL_WIDTH,
          y: writer.y - 9,
          size: 9,
          font: writer.font,
          color: rgb(0.09, 0.09, 0.09),
        });
      }

      writer.y -= lineHeight;
    }
  }

  writer.y -= SECTION_GAP;
}

export async function buildSearchResultsPdf(
  query: string,
  matches: SearchMatch[],
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const boldFont = await doc.embedFont(StandardFonts.HelveticaBold);
  const writer: PdfWriter = {
    doc,
    page: doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]),
    font,
    boldFont,
    y: PAGE_HEIGHT - MARGIN,
  };

  drawLines(writer, wrapText("Search results", boldFont, 18, CONTENT_WIDTH), {
    font: boldFont,
    size: 18,
  });
  writer.y -= 6;
  drawLines(writer, wrapText(`Query: ${query}`, font, 11, CONTENT_WIDTH), {
    font,
    size: 11,
  });
  drawLines(
    writer,
    wrapText(
      `${matches.length} matching ${matches.length === 1 ? "row" : "rows"}`,
      font,
      11,
      CONTENT_WIDTH,
    ),
    { font, size: 11 },
  );
  writer.y -= SECTION_GAP;

  if (matches.length === 0) {
    drawLines(writer, ["No matching rows found."], { font, size: 11 });
  } else {
    for (const match of matches) {
      drawMatch(writer, match);
    }
  }

  const pages = doc.getPages();
  pages.forEach((page, index) => {
    const label = `Page ${index + 1} of ${pages.length}`;
    page.drawText(label, {
      x: PAGE_WIDTH - MARGIN - font.widthOfTextAtSize(label, 9),
      y: 20,
      size: 9,
      font,
      color: rgb(0.4, 0.4, 0.4),
    });
  });

  return doc.save();
}

export function pdfFileName(query: string): string {
  const safeQuery = query
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

  return safeQuery ? `search-results-${safeQuery}.pdf` : "search-results.pdf";
}
