import ExcelJS from "exceljs";

export type SearchField = {
  header: string;
  value: string;
};

export type SearchMatch = {
  file: string;
  sheet: string;
  rowNumber: number;
  fields: SearchField[];
};

const HEADER_MARKER = "UNIT PRICE";

function formatDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function unknownValueToString(value: unknown): string {
  if (value == null) {
    return "";
  }

  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  if (value instanceof Date) {
    return formatDate(value);
  }

  if (typeof value === "object") {
    if ("richText" in value && Array.isArray(value.richText)) {
      return value.richText
        .map((part) =>
          part && typeof part === "object" && "text" in part
            ? String(part.text ?? "")
            : "",
        )
        .join("");
    }

    if ("result" in value) {
      return unknownValueToString(value.result);
    }

    if ("text" in value && typeof value.text === "string") {
      return value.text;
    }

    if ("error" in value) {
      return String(value.error);
    }
  }

  return "";
}

export function cellToString(cell: ExcelJS.Cell): string {
  return unknownValueToString(cell.value);
}

function rowValues(row: ExcelJS.Row): string[] {
  const columnCount = Math.max(row.cellCount, row.worksheet.columnCount);
  const values: string[] = [];

  for (let colNumber = 1; colNumber <= columnCount; colNumber += 1) {
    values.push(cellToString(row.getCell(colNumber)));
  }

  while (values.length > 0 && values[values.length - 1] === "") {
    values.pop();
  }

  return values;
}

function isHeaderRow(values: string[]): boolean {
  return values.some((value) => value.trim().toUpperCase() === HEADER_MARKER);
}

function findHeaderRows(worksheet: ExcelJS.Worksheet): number[] {
  const headerRows: number[] = [];

  worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (isHeaderRow(rowValues(row))) {
      headerRows.push(rowNumber);
    }
  });

  return headerRows;
}

function headerRowForMatch(headerRows: number[], rowNumber: number): number | null {
  for (let index = headerRows.length - 1; index >= 0; index -= 1) {
    if (headerRows[index] <= rowNumber) {
      return headerRows[index];
    }
  }

  return null;
}

function uniqueHeader(header: string, seen: Map<string, number>): string {
  const count = seen.get(header) ?? 0;
  seen.set(header, count + 1);
  return count === 0 ? header : `${header} (${count + 1})`;
}

function mapRowToHeaders(values: string[], headers: string[] | null): SearchField[] {
  const seen = new Map<string, number>();
  const columnCount = Math.max(values.length, headers?.length ?? 0);
  const fields: SearchField[] = [];

  for (let index = 0; index < columnCount; index += 1) {
    const value = values[index] ?? "";
    const rawHeader = headers?.[index]?.trim() ?? "";

    if (!rawHeader && !value) {
      continue;
    }

    const header = uniqueHeader(rawHeader || `Column ${index + 1}`, seen);
    fields.push({ header, value });
  }

  return fields;
}

export async function searchExcelFile(
  filePath: string,
  fileName: string,
  query: string,
): Promise<SearchMatch[]> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  const needle = query.toLowerCase();
  const matches: SearchMatch[] = [];

  for (const worksheet of workbook.worksheets) {
    const headerRows = findHeaderRows(worksheet);

    worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      const values = rowValues(row);
      const matched = values.some((value) => value.toLowerCase().includes(needle));

      if (!matched) {
        return;
      }

      const headerRowNumber = headerRowForMatch(headerRows, rowNumber);
      const headers =
        headerRowNumber == null ? null : rowValues(worksheet.getRow(headerRowNumber));

      matches.push({
        file: fileName,
        sheet: worksheet.name,
        rowNumber,
        fields: mapRowToHeaders(values, headers),
      });
    });
  }

  return matches;
}
