import { escapeHtml } from './convert'

/** Wrap an HTML fragment into a complete, self-contained page (no external requests of its own). */
export function buildHtmlDocument(fragment: string, title: string, css: string): string {
	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
${css.trim()}
</style>
</head>
<body>
<main class="doc">
${fragment}
</main>
</body>
</html>
`
}

/** A file name that is safe on every platform. */
export function safeFileName(base: string, ext: string): string {
	const stem = base.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'converted'
	return `${stem}.${ext}`
}
