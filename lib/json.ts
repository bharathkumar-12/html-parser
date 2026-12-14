// Pure JSON helpers: parsing with a usable error location, formatting, and a short structure summary.

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json }

export type ParseResult =
	| { ok: true; value: Json }
	| { ok: false; message: string; line: number | null; column: number | null; offset: number | null }

/** Largest input we try to convert, in characters. Bigger documents make the page unresponsive. */
export const MAX_INPUT_CHARS = 2_000_000

const isRecord = (v: unknown): v is { [key: string]: Json } => typeof v === 'object' && v !== null && !Array.isArray(v)

/** 1-based line and column of a 0-based offset. */
export function locate(text: string, offset: number): { line: number; column: number } {
	const end = Math.max(0, Math.min(offset, text.length))
	let line = 1
	let lastBreak = -1
	for (let i = 0; i < end; i++) {
		if (text.charCodeAt(i) === 10) {
			line++
			lastBreak = i
		}
	}
	return { line, column: end - lastBreak }
}

/** 0-based offset of a 1-based line and column, or null when it is outside the text. */
export function offsetOf(text: string, line: number, column: number): number | null {
	if (line < 1 || column < 1) return null
	let offset = 0
	for (let l = 1; l < line; l++) {
		const next = text.indexOf('\n', offset)
		if (next === -1) return null
		offset = next + 1
	}
	return Math.min(offset + column - 1, text.length)
}

/**
 * Engines word JSON.parse errors differently (and only some say where). This pulls a position out
 * of the common formats and removes it from the message, so the UI can show its own consistent one.
 */
export function describeParseError(text: string, error: unknown): Extract<ParseResult, { ok: false }> {
	let message = error instanceof Error ? error.message : String(error)
	let offset: number | null = null
	let line: number | null = null
	let column: number | null = null

	// V8: "... in JSON at position 20 (line 1 column 21)"
	const pos = /\bposition (\d+)/i.exec(message)
	if (pos) offset = Number(pos[1])
	// V8 and Firefox: "line 3 column 7"
	const lc = /\bline (\d+) column (\d+)/i.exec(message)
	if (lc) {
		line = Number(lc[1])
		column = Number(lc[2])
	}

	message = message
		.replace(/\s*\((?:line \d+ column \d+)\)/i, '')
		.replace(/\s+at (?:position \d+|line \d+ column \d+)(?: of the JSON data)?/i, '')
		.replace(/^JSON\.parse:\s*/i, '')
		.replace(/^JSON Parse error:\s*/i, '')
		.replace(/,?\s*"[^"]*"\s+is not valid JSON$/, ' (not valid JSON)')
		.trim()

	if (offset === null && line !== null && column !== null) offset = offsetOf(text, line, column)
	if (offset === null && /end of (?:JSON )?(?:input|data)/i.test(message)) offset = text.length
	if (offset !== null && (line === null || column === null)) {
		const at = locate(text, offset)
		line = at.line
		column = at.column
	}
	return { ok: false, message: message || 'Not valid JSON', line, column, offset }
}

export function parseJson(text: string): ParseResult {
	try {
		return { ok: true, value: JSON.parse(text) as Json }
	} catch (error) {
		return describeParseError(text, error)
	}
}

export const formatJson = (value: Json, spaces = 2) => JSON.stringify(value, null, spaces)
export const minifyJson = (value: Json) => JSON.stringify(value)

/** Sort object keys alphabetically at every level. Array order is kept. */
export function sortKeys(value: Json): Json {
	if (Array.isArray(value)) return value.map(sortKeys)
	if (isRecord(value)) {
		// fromEntries defines own properties, so a "__proto__" key stays data instead of changing the prototype.
		return Object.fromEntries(
			Object.keys(value)
				.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
				.map((k) => [k, sortKeys(value[k])]),
		)
	}
	return value
}

export interface Summary {
	kind: 'object' | 'array' | 'string' | 'number' | 'boolean' | 'null'
	/** Entries in the root array or object, else 0. */
	size: number
	/** Levels of nesting below the root (a flat object is 1). */
	depth: number
	/** Every value in the document, containers included. */
	nodes: number
}

export function summarize(value: Json): Summary {
	let nodes = 0
	const walk = (v: Json, level: number): number => {
		nodes++
		if (Array.isArray(v)) return v.reduce<number>((d, item) => Math.max(d, walk(item, level + 1)), level + 1)
		if (isRecord(v)) return Object.keys(v).reduce<number>((d, k) => Math.max(d, walk(v[k], level + 1)), level + 1)
		return level
	}
	const depth = walk(value, 0)
	const kind = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value === 'object' ? 'object' : (typeof value as 'string' | 'number' | 'boolean')
	const size = Array.isArray(value) ? value.length : isRecord(value) ? Object.keys(value).length : 0
	return { kind, size, depth, nodes }
}

export function formatBytes(chars: number): string {
	if (chars < 1000) return `${chars} B`
	if (chars < 1_000_000) return `${(chars / 1000).toFixed(chars < 10_000 ? 1 : 0)} KB`
	return `${(chars / 1_000_000).toFixed(1)} MB`
}

/** True when any array in the document has more than `n` items. */
export function hasArrayLongerThan(value: Json, n: number): boolean {
	if (Array.isArray(value)) return value.length > n || value.some((v) => hasArrayLongerThan(v, n))
	if (isRecord(value)) return Object.keys(value).some((k) => hasArrayLongerThan(value[k], n))
	return false
}

export type EditorStatus =
	| { kind: 'empty' }
	| { kind: 'valid'; summary: string }
	| { kind: 'invalid'; message: string; line: number | null; column: number | null; offset: number | null }

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** "Array · 4 items · 2 levels · 1.2 KB" */
export function describeSummary(s: Summary, chars: number): string {
	const parts: string[] = []
	if (s.kind === 'array') parts.push('Array', plural(s.size, 'item', 'items'))
	else if (s.kind === 'object') parts.push('Object', plural(s.size, 'key', 'keys'))
	else parts.push(s.kind === 'null' ? 'null' : s.kind.charAt(0).toUpperCase() + s.kind.slice(1))
	if (s.depth > 1) parts.push(plural(s.depth, 'level', 'levels'))
	parts.push(formatBytes(chars))
	return parts.join(' · ')
}
