import { access, readdir } from "node:fs/promises";
import path from "node:path";

const DATA_DIR = path.resolve(process.cwd(), "data");
const DATA_FOLDERS = ["APAC", "MEA"] as const;
const EXCEL_EXTENSIONS = new Set([".xlsx", ".xlsm"]);

type DataFolder = (typeof DATA_FOLDERS)[number];

export class DataFileError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "DataFileError";
    this.status = status;
  }
}

function parseListedFileName(listedName: string): {
  folder: DataFolder;
  fileName: string;
} {
  const trimmed = listedName.trim();

  for (const folder of DATA_FOLDERS) {
    const suffix = ` ${folder}`;
    if (trimmed.endsWith(suffix)) {
      return {
        folder,
        fileName: trimmed.slice(0, -suffix.length).trim(),
      };
    }
  }

  throw new DataFileError(
    `File name must end with APAC or MEA: ${listedName}`,
    400,
  );
}

export function resolveDataFilePath(listedName: string): string {
  const { folder, fileName } = parseListedFileName(listedName);

  if (!fileName) {
    throw new DataFileError("File name cannot be empty.", 400);
  }

  if (fileName !== path.basename(fileName) || fileName.includes("..")) {
    throw new DataFileError(`Invalid file name: ${listedName}`, 400);
  }

  if (fileName.startsWith(".") || fileName.startsWith("~$")) {
    throw new DataFileError(`Invalid file name: ${listedName}`, 400);
  }

  const extension = path.extname(fileName).toLowerCase();
  if (!EXCEL_EXTENSIONS.has(extension)) {
    throw new DataFileError(`File is not an Excel workbook: ${fileName}`, 400);
  }

  const resolved = path.resolve(DATA_DIR, folder, fileName);
  const relative = path.relative(DATA_DIR, resolved);

  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new DataFileError(`Invalid file name: ${listedName}`, 400);
  }

  return resolved;
}

export async function assertDataFileExists(filePath: string, fileName: string) {
  try {
    await access(filePath);
  } catch {
    throw new DataFileError(`File not found in data folder: ${fileName}`, 404);
  }
}

async function listFilesInFolder(folder: DataFolder): Promise<string[]> {
  const folderPath = path.join(DATA_DIR, folder);

  try {
    const entries = await readdir(folderPath, { withFileTypes: true });

    return entries
      .filter(
        (entry) =>
          entry.isFile() &&
          !entry.name.startsWith(".") &&
          !entry.name.startsWith("~$"),
      )
      .map((entry) => `${entry.name} ${folder}`);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }

    throw error;
  }
}

export async function listDataFileNames(): Promise<string[]> {
  const fileNames = (
    await Promise.all(DATA_FOLDERS.map((folder) => listFilesInFolder(folder)))
  ).flat();

  return fileNames.sort((a, b) => a.localeCompare(b));
}

export function parseFileNames(files: unknown): string[] {
  if (!Array.isArray(files) || files.length === 0) {
    throw new DataFileError(
      'Request body must include a non-empty "files" array.',
      400,
    );
  }

  if (!files.every((fileName) => typeof fileName === "string")) {
    throw new DataFileError('Each entry in "files" must be a string.', 400);
  }

  return files;
}
