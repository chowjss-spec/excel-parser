import type { SearchField, SearchMatch } from "@/lib/excel-search";
import { buildSearchResultsPdf, pdfFileName } from "@/lib/search-pdf";

type ExportRequestBody = {
  query?: unknown;
  matches?: unknown;
};

function parseQuery(query: unknown): string {
  if (typeof query !== "string" || query.trim() === "") {
    throw new Error('Request body must include a non-empty "query" string.');
  }

  return query.trim();
}

function parseField(field: unknown): SearchField {
  if (
    !field ||
    typeof field !== "object" ||
    !("header" in field) ||
    !("value" in field) ||
    typeof field.header !== "string" ||
    typeof field.value !== "string"
  ) {
    throw new Error("Each match field must include string header and value.");
  }

  return { header: field.header, value: field.value };
}

function parseMatch(match: unknown): SearchMatch {
  if (!match || typeof match !== "object") {
    throw new Error("Each match must be an object.");
  }

  if (
    !("file" in match) ||
    !("sheet" in match) ||
    !("rowNumber" in match) ||
    !("fields" in match) ||
    typeof match.file !== "string" ||
    typeof match.sheet !== "string" ||
    typeof match.rowNumber !== "number" ||
    !Array.isArray(match.fields)
  ) {
    throw new Error(
      "Each match must include file, sheet, rowNumber, and fields.",
    );
  }

  return {
    file: match.file,
    sheet: match.sheet,
    rowNumber: match.rowNumber,
    fields: match.fields.map(parseField),
  };
}

function parseMatches(matches: unknown): SearchMatch[] {
  if (!Array.isArray(matches)) {
    throw new Error('Request body must include a "matches" array.');
  }

  return matches.map(parseMatch);
}

export async function POST(request: Request) {
  let body: ExportRequestBody;

  try {
    body = (await request.json()) as ExportRequestBody;
  } catch {
    return Response.json(
      { error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

  try {
    const query = parseQuery(body.query);
    const matches = parseMatches(body.matches);
    const pdfBytes = await buildSearchResultsPdf(query, matches);
    const fileName = pdfFileName(query);

    return new Response(Buffer.from(pdfBytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${fileName}"`,
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not export PDF.";
    return Response.json({ error: message }, { status: 400 });
  }
}
