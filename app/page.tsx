import { Suspense } from "react";
import { FileSearch } from "./file-search";
import { listDataFileNames } from "@/lib/data-files";

export const metadata = {
  title: "Data files",
  description: "Search Excel files in the APAC and MEA folders",
};

async function DataFileSearch() {
  let fileNames: string[];

  try {
    fileNames = await listDataFileNames();
  } catch {
    return <p className="text-zinc-600 dark:text-zinc-400">Could not read the data folder.</p>;
  }

  if (fileNames.length === 0) {
    return (
      <p className="text-zinc-600 dark:text-zinc-400">
        No files found in the APAC or MEA folders.
      </p>
    );
  }

  return <FileSearch fileNames={fileNames} />;
}

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center gap-6 px-6 py-16">
      <h1 className="text-4xl font-semibold tracking-tight">Data files</h1>
      <Suspense
        fallback={
          <p className="text-zinc-600 dark:text-zinc-400">Loading files...</p>
        }
      >
        <DataFileSearch />
      </Suspense>
    </main>
  );
}
