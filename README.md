# JSON Atelier

Turn JSON into clean **HTML** or **Markdown** in the browser. Paste a document, open a file, drop one in, or load a public API by URL; check the preview; then copy the result or download it as a standalone `.html` or `.md` file.

Everything runs client-side. Pasted JSON and opened files are never uploaded.

![Array of records rendered as a table](docs/screenshots/table.png)

| Nested data | Markdown source |
| --- | --- |
| ![Nested objects and a nested table](docs/screenshots/nested.png) | ![Markdown output](docs/screenshots/markdown.png) |

| Clear errors with a way to jump to them | Hostile strings stay text |
| --- | --- |
| ![Syntax error with line and column](docs/screenshots/error.png) | ![Escaping sample](docs/screenshots/escaping.png) |

## What it does

- **Input**: type or paste, **Open file…**, drag and drop a `.json` file, pick one of five **samples**, or **load from a URL**. Format, minify and sort keys with one click.
- **Useful errors**: a syntax error shows its line and column, and **Go to error** selects the offending character in the editor. Output and export are disabled until the JSON is valid.
- **Smart structure**: objects become definition lists, arrays of flat records become tables (columns are the union of keys; missing values show "—"), other arrays become lists. URLs become links and image URLs become images. `first_name` and `avatarURL` read as "First name" and "Avatar URL" (switch it off to keep raw keys).
- **Two formats, two views**: HTML or Markdown, as a rendered preview or as source.
- **Copy and download**: copy the fragment, or download a self-contained `.html` page (its CSS is embedded) or a `.md` file. Long lists are capped at 200 items in the preview only; copy and download always contain everything.
- **History**: documents you edit, open or fetch are remembered on this device (up to 12, none over 150 KB). Restore, delete, or clear them with Undo.
- Options and the last document are restored on reload. Fully usable on a phone.

## Safe by construction

JSON from an API is untrusted, so it is never allowed to become markup:

- Every key and value is escaped when HTML or Markdown is generated (`lib/convert.ts`). Markdown syntax in values is escaped so it renders literally, including inside tables and list items.
- Links are only emitted for absolute `http(s)` URLs, and images only for `http(s)` or same-site paths with an image extension. `javascript:`, `data:` and `file:` values are shown as plain text.
- Links open with `rel="noopener noreferrer nofollow"`, and images use `referrerpolicy="no-referrer"` and lazy loading.
- The result then passes through DOMPurify, and Markdown is rendered by markdown-it with raw HTML disabled.
- The **Escaping test** sample contains XSS and Markdown-injection strings for you to see this working.

## Loading from a URL

A plain `GET` from your browser, with **no cookies, no custom headers and no referrer**. That means it works with public APIs that allow cross-origin requests (CORS) and cannot call APIs that need an API key. That is deliberate: a key typed into or embedded in a static page is exposed. If you need keyed APIs, put a small proxy in front and add it as a server route. The history entry keeps only the host and path, never the query string.

Images found in fetched data are loaded from their own servers (which can reveal your IP address to them). Untick **Show images** to avoid that.

## Tech stack

Nuxt 3.21 · Vue 3.5 · TypeScript · Tailwind CSS 3 · markdown-it · DOMPurify · Vitest. The converters are plain TypeScript with no framework imports, so they could be reused in a script or a server route.

## Getting started

Requires Node 20.19+ or 22.12+ (see `.nvmrc`).

```bash
npm install
npm run dev        # http://localhost:3000
```

```bash
npm test           # unit tests
npm run typecheck
npm run build      # production build into .output/
npm run preview
```

## Project layout

```
lib/convert.ts      toHtml, toMarkdown, escaping, URL rules, key humanising
lib/json.ts         parsing with error locations, format/minify/sort, summaries
lib/fetchJson.ts    fetch-from-URL with timeout, size limit and plain-language errors
lib/history.ts      pure history list rules (dedupe, caps, validation)
lib/markdownRender.ts, lib/sanitize.ts, lib/exportDoc.ts, lib/storage.ts, lib/samples.ts
composables/        useHistory, useToast
components/         JsonEditor, OutputPane, FetchBar, HistoryDialog, AppIcon
assets/css/doc.css  styles for converted HTML, shared by the preview and the downloaded file
tests/              78 unit tests
```

## Notes and limits

- Input is limited to 2 MB. Numbers beyond JavaScript's safe integer range lose precision, as with any `JSON.parse`.
- In Markdown output, whitespace and newlines inside strings are collapsed to single spaces so a value can never start a new block.
- Recent documents are stored in `localStorage` (key prefix `json-atelier:v1:`). If you convert sensitive data, use **History → Clear all**.
