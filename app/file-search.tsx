"use client";

import { FormEvent, useState } from "react";

type SearchField = {
  header: string;
  value: string;
};

type SearchMatch = {
  file: string;
  sheet: string;
  rowNumber: number;
  fields: SearchField[];
};

type FileSearchProps = {
  fileNames: string[];
};

export function FileSearch({ fileNames }: FileSearchProps) {
  const [selectedFiles, setSelectedFiles] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<SearchMatch[] | null>(null);
  const [searchedQuery, setSearchedQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  function toggleFile(fileName: string) {
    setSelectedFiles((current) =>
      current.includes(fileName)
        ? current.filter((name) => name !== fileName)
        : [...current, fileName],
    );
  }

  async function handleProceed(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (selectedFiles.length === 0) {
      setMatches(null);
      setError("Select at least one data file.");
      return;
    }

    if (query.trim() === "") {
      setMatches(null);
      setError("Enter a search term.");
      return;
    }

    setIsSearching(true);

    try {
      const response = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          files: selectedFiles,
          query: query.trim(),
        }),
      });

      const data = (await response.json()) as {
        error?: string;
        matches?: SearchMatch[];
      };

      if (!response.ok) {
        setMatches(null);
        setError(data.error ?? "Search failed.");
        return;
      }

      setMatches(data.matches ?? []);
      setSearchedQuery(query.trim());
    } catch {
      setMatches(null);
      setError("Search failed.");
    } finally {
      setIsSearching(false);
    }
  }

  async function handleExportPdf() {
    if (!matches || matches.length === 0) {
      return;
    }

    setError(null);
    setIsExporting(true);

    try {
      const response = await fetch("/api/export-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: searchedQuery,
          matches,
        }),
      });

      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        setError(data.error ?? "Could not export PDF.");
        return;
      }

      const blob = await response.blob();
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const disposition = response.headers.get("Content-Disposition");
      const fileNameMatch = disposition?.match(/filename="([^"]+)"/);

      link.href = downloadUrl;
      link.download = fileNameMatch?.[1] ?? "search-results.pdf";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(downloadUrl);
    } catch {
      setError("Could not export PDF.");
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <form onSubmit={handleProceed} className="flex w-full max-w-5xl flex-col gap-6">
      <ul className="flex flex-col gap-3">
        {fileNames.map((fileName) => (
          <li key={fileName}>
            <label className="flex items-center gap-3 text-left">
              <input
                type="checkbox"
                checked={selectedFiles.includes(fileName)}
                onChange={() => toggleFile(fileName)}
                className="h-4 w-4"
              />
              <span>{fileName}</span>
            </label>
          </li>
        ))}
      </ul>

      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="sr-only" htmlFor="search-term">
          Search term
        </label>
        <input
          id="search-term"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search term"
          className="flex-1 rounded border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"
        />
        <button
          type="submit"
          disabled={isSearching}
          className="rounded bg-foreground px-4 py-2 text-background disabled:opacity-60"
        >
          {isSearching ? "Searching..." : "Proceed"}
        </button>
      </div>

      {error ? <p className="text-red-600 dark:text-red-400">{error}</p> : null}

      {matches ? (
        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-xl font-semibold">
              {matches.length === 0
                ? "No matching rows found."
                : `${matches.length} matching ${matches.length === 1 ? "row" : "rows"}`}
            </h2>
            {matches.length > 0 ? (
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={isExporting}
                className="rounded border border-zinc-300 px-4 py-2 dark:border-zinc-700 disabled:opacity-60"
              >
                {isExporting ? "Exporting..." : "Export PDF"}
              </button>
            ) : null}
          </div>
          {matches.map((match) => (
            <article
              key={`${match.file}-${match.sheet}-${match.rowNumber}`}
              className="overflow-x-auto rounded border border-zinc-200 p-4 dark:border-zinc-800"
            >
              <p className="mb-2 text-sm text-zinc-600 dark:text-zinc-400">
                {match.file} · {match.sheet} · row {match.rowNumber}
              </p>
              <dl className="grid grid-cols-[minmax(8rem,12rem)_1fr] gap-x-4 gap-y-1 text-sm">
                {match.fields
                  .filter((field) => field.value !== "")
                  .map((field) => (
                    <div key={`${match.rowNumber}-${field.header}`} className="contents">
                      <dt className="font-medium text-zinc-600 dark:text-zinc-400">
                        {field.header}
                      </dt>
                      <dd className="whitespace-pre-wrap break-words">{field.value}</dd>
                    </div>
                  ))}
              </dl>
            </article>
          ))}
        </section>
      ) : null}
    </form>
  );
}
