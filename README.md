# Excel Parser

A TypeScript [Next.js](https://nextjs.org) app that searches Excel files in the `data/APAC` and `data/MEA` folders.

## Getting Started

Install dependencies if needed:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to select data files, enter a search term, and view matching rows. File names include the parent folder, such as `report.xlsx APAC`. Each value is mapped to the column header from the row that contains `UNIT PRICE`. After a search with matches, use **Export PDF** to download all results.

Search selected files with `POST /api/search`:

```bash
curl -X POST http://localhost:3000/api/search \
  -H "Content-Type: application/json" \
  -d "{\"files\":[\"PI - TSEHK - FY2021 - 2025.xlsx APAC\"],\"query\":\"SO70253\"}"
```

Export the current search results with `POST /api/export-pdf`:

```bash
curl -X POST http://localhost:3000/api/export-pdf \
  -H "Content-Type: application/json" \
  -d "{\"query\":\"115023B\",\"matches\":[{\"file\":\"PI - TSEHK - FY2021 - 2025.xlsx APAC\",\"sheet\":\"TSH05042021 BGPART\",\"rowNumber\":24,\"fields\":[{\"header\":\"Romac#\",\"value\":\"115023B\"}]}]}" \
  --output search-results.pdf
```

## Scripts

- `npm run dev` — start the development server
- `npm run build` — create a production build
- `npm start` — run the production server
- `npm run lint` — run ESLint
