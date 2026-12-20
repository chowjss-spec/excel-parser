import {
  DataFileError,
  assertDataFileExists,
  parseFileNames,
  resolveDataFilePath,
} from "@/lib/data-files";
import { searchExcelFile } from "@/lib/excel-search";

type SearchRequestBody = {
  files?: unknown;
  query?: unknown;
};

function parseQuery(query: unknown): string {
  if (typeof query !== "string" || query.trim() === "") {
    throw new DataFileError('Request body must include a non-empty "query" string.', 400);
  }

  return query.trim();
}

export async function POST(request: Request) {
  let body: SearchRequestBody;

  try {
    body = (await request.json()) as SearchRequestBody;
  } catch {
    return Response.json(
      { error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

  try {
    const fileNames = parseFileNames(body.files);
    const query = parseQuery(body.query);
    const matches = [];

    for (const fileName of fileNames) {
      const filePath = resolveDataFilePath(fileName);
      await assertDataFileExists(filePath, fileName);

      try {
        matches.push(...(await searchExcelFile(filePath, fileName, query)));
      } catch {
        throw new DataFileError(`Could not search Excel file: ${fileName}`, 400);
      }
    }

    return Response.json({ query, matches });
  } catch (error) {
    if (error instanceof DataFileError) {
      return Response.json({ error: error.message }, { status: error.status });
    }

    throw error;
  }
}
