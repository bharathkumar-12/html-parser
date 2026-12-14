import type { Json } from './json'

// Turns a parsed JSON value into an HTML fragment or Markdown text. Everything user-controlled
// (keys, strings, URLs) is escaped here, so the output is safe by construction. The app also runs
// the HTML through DOMPurify as a second layer.

export interface ConvertOptions {
	/** "first_name" and "firstName" become "First name". */
	humanizeKeys: boolean
	/** Show image URLs as images instead of links. */
	images: boolean
	/** Show arrays of flat records as tables. */
	tables: boolean
	/** Nesting deeper than this is replaced by a note. */
	maxDepth: number
	/** Items shown per array; the rest are summarised. Use Infinity for a complete export. */
	maxItems: number
	/** Turns same-site image paths ("/img/a.png") into absolute URLs. Needed for files that leave the site. */
	baseUrl: string
}

export const DEFAULT_OPTIONS: ConvertOptions = { humanizeKeys: true, images: true, tables: true, maxDepth: 24, maxItems: Infinity, baseUrl: '' }

type Obj = { [key: string]: Json }
const isObj = (v: Json): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
type Scalar = null | boolean | number | string
const isScalar = (v: Json): v is Scalar => v === null || typeof v !== 'object'

// ---------- keys, URLs, escaping ----------

export function escapeHtml(text: string): string {
	return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

const ACRONYMS = new Set(['id', 'url', 'uri', 'api', 'uuid', 'html', 'css', 'json', 'sku', 'ip', 'ui', 'ux', 'seo', 'sql'])

/** "first_name" -> "First name", "avatarURL" -> "Avatar URL", "user_id" -> "User ID". */
export function humanizeKey(key: string): string {
	if (key === '') return '(empty key)'
	const words = key
		.replace(/([a-z0-9])([A-Z])/g, '$1 $2')
		.replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
		.split(/[\s_\-.]+/)
		.filter(Boolean)
	if (!words.length) return key
	const text = words
		.map((w) => (ACRONYMS.has(w.toLowerCase()) || (w === w.toUpperCase() && /[A-Z]/.test(w)) ? w.toUpperCase() : w.toLowerCase()))
		.join(' ')
	return text.charAt(0).toUpperCase() + text.slice(1)
}

const IMAGE_EXT = /\.(?:png|jpe?g|gif|webp|avif|svg)$/i

/** An absolute http(s) URL (normalised), or null. Anything else (javascript:, data:, file:, ...) is refused. */
export function linkUrl(text: string): string | null {
	const s = text.trim()
	if (s !== text || !/^https?:\/\/\S+$/i.test(s)) return null
	try {
		const url = new URL(s)
		return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null
	} catch {
		return null
	}
}

/** An http(s) URL or a same-site path ("/img/a.png") that points at an image, or null. */
export function imageUrl(text: string): string | null {
	const s = text.trim()
	if (s !== text) return null
	const absolute = linkUrl(s)
	if (absolute) return IMAGE_EXT.test(new URL(absolute).pathname) ? absolute : null
	if (/^\/(?!\/)[^\s<>"'`\\]*$/.test(s)) {
		const path = s.split(/[?#]/)[0]
		if (IMAGE_EXT.test(path)) return s
	}
	return null
}

/** Escape Markdown syntax so text renders exactly as written. Whitespace is collapsed to single spaces. */
export function escapeMarkdown(text: string, atLineStart = false): string {
	let s = text.replace(/\s+/g, ' ').trim()
	s = s.replace(/\\/g, '\\\\').replace(/([`*_[\]<>|~&])/g, '\\$1')
	if (atLineStart) s = s.replace(/^([#>+-])/, '\\$1').replace(/^(\d+)([.)])/, '$1\\$2')
	return s
}

const resolveImage = (src: string, o: ConvertOptions) => {
	if (!o.baseUrl || !src.startsWith('/')) return src
	try {
		return new URL(src, o.baseUrl).href
	} catch {
		return src
	}
}

// ---------- shared structure rules ----------

const MAX_TABLE_COLUMNS = 12

/** Columns for an array of flat records (every value a scalar or a short list of scalars), else null. */
export function tableColumns(items: Json[]): string[] | null {
	if (!items.length) return null
	const columns: string[] = []
	const seen = new Set<string>()
	for (const item of items) {
		if (!isObj(item)) return null
		for (const key of Object.keys(item)) {
			const v = item[key]
			const flat = isScalar(v) || (Array.isArray(v) && v.length <= 8 && v.every(isScalar))
			if (!flat) return null
			if (!seen.has(key)) {
				seen.add(key)
				columns.push(key)
			}
		}
	}
	return columns.length && columns.length <= MAX_TABLE_COLUMNS ? columns : null
}

const label = (key: string, o: ConvertOptions) => (o.humanizeKeys ? humanizeKey(key) : key === '' ? '(empty key)' : key)

// ---------- HTML ----------

function scalarHtml(v: Scalar, key: string, o: ConvertOptions): string {
	if (v === null) return '<em>null</em>'
	if (typeof v === 'boolean') return `<code>${v}</code>`
	if (typeof v === 'number') return escapeHtml(String(v))
	if (v === '') return '<em>empty</em>'
	if (o.images) {
		const src = imageUrl(v)
		if (src) return `<img src="${escapeHtml(resolveImage(src, o))}" alt="${escapeHtml(label(key, o))}" loading="lazy" referrerpolicy="no-referrer">`
	}
	const href = linkUrl(v)
	if (href) return `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer nofollow">${escapeHtml(v)}</a>`
	return escapeHtml(v).replace(/\r?\n/g, '<br>\n')
}

function cellHtml(v: Json | undefined, key: string, o: ConvertOptions): string {
	if (v === undefined) return '—'
	if (Array.isArray(v)) return v.map((x) => scalarHtml(x as Scalar, key, o)).join(', ') || '<em>empty</em>'
	return scalarHtml(v as Scalar, key, o)
}

function moreHtml(hidden: number) {
	return hidden > 0 ? `<p><em>…and ${hidden} more ${hidden === 1 ? 'item' : 'items'}</em></p>` : ''
}

function valueHtml(v: Json, key: string, o: ConvertOptions, depth: number): string {
	if (isScalar(v)) return scalarHtml(v, key, o)
	if (depth >= o.maxDepth) return '<em>… nested too deeply to show</em>'

	if (Array.isArray(v)) {
		if (!v.length) return '<em>empty list</em>'
		const shown = v.slice(0, o.maxItems)
		const rest = v.length - shown.length
		const columns = o.tables ? tableColumns(shown) : null
		if (columns) {
			const head = columns.map((c) => `<th scope="col">${escapeHtml(label(c, o))}</th>`).join('')
			const rows = shown.map((row) => `<tr>${columns.map((c) => `<td>${cellHtml((row as Obj)[c], c, o)}</td>`).join('')}</tr>`).join('\n')
			return `<table>\n<thead><tr>${head}</tr></thead>\n<tbody>\n${rows}\n</tbody>\n</table>${moreHtml(rest)}`
		}
		const tag = shown.every(isScalar) ? 'ul' : 'ol'
		return `<${tag}>\n${shown.map((x) => `<li>${valueHtml(x, key, o, depth + 1)}</li>`).join('\n')}\n</${tag}>${moreHtml(rest)}`
	}

	const entries = Object.keys(v)
	if (!entries.length) return '<em>empty object</em>'
	return `<dl>\n${entries.map((k) => `<dt>${escapeHtml(label(k, o))}</dt>\n<dd>${valueHtml(v[k], k, o, depth + 1)}</dd>`).join('\n')}\n</dl>`
}

/** An HTML fragment: `dl` for objects, `table` for flat records, `ul`/`ol` for other arrays. No classes or inline styles. */
export function toHtml(value: Json, options: Partial<ConvertOptions> = {}): string {
	const o = { ...DEFAULT_OPTIONS, ...options }
	return isScalar(value) ? `<p>${scalarHtml(value, 'value', o)}</p>` : valueHtml(value, 'value', o, 0)
}

// ---------- Markdown ----------

function scalarMd(v: Scalar, key: string, o: ConvertOptions, atLineStart: boolean): string {
	if (v === null) return '*null*'
	if (typeof v === 'boolean') return `\`${v}\``
	if (typeof v === 'number') return String(v)
	if (v.trim() === '') return '*empty*'
	if (o.images) {
		const src = imageUrl(v)
		if (src) return `![${escapeMarkdown(label(key, o))}](<${resolveImage(src, o)}>)`
	}
	const href = linkUrl(v)
	if (href) return `<${href}>`
	return escapeMarkdown(v, atLineStart)
}

// escapeMarkdown already escapes "|" in text; a URL is the only way to get a bare one into a cell.
const escapeBarePipes = (s: string) => s.replace(/(\\?)\|/g, (m, backslash) => (backslash ? m : '\\|'))

const cellMd = (v: Json | undefined, key: string, o: ConvertOptions) =>
	escapeBarePipes(v === undefined ? '—' : Array.isArray(v) ? v.map((x) => scalarMd(x as Scalar, key, o, false)).join(', ') || '*empty*' : scalarMd(v as Scalar, key, o, false))

const NAME_KEYS = ['name', 'title', 'label', 'username', 'slug', 'id']

/** A readable heading for an array item, taken from a name-like field when there is one. */
function itemLabel(item: Json, index: number): string {
	if (isObj(item)) {
		for (const k of NAME_KEYS) {
			const v = item[k]
			if ((typeof v === 'string' && v.trim()) || typeof v === 'number') return `**${escapeMarkdown(String(v))}**`
		}
	}
	return `**Item ${index + 1}**`
}

function tableMd(items: Json[], columns: string[], o: ConvertOptions): string[] {
	const head = `| ${columns.map((c) => escapeMarkdown(label(c, o))).join(' | ')} |`
	const rule = `| ${columns.map(() => '---').join(' | ')} |`
	const rows = items.map((r) => `| ${columns.map((c) => cellMd((r as Obj)[c], c, o)).join(' | ')} |`)
	return [head, rule, ...rows]
}

const indent = (lines: string[], by = '  ') => lines.map((l) => (l === '' ? l : by + l))

/** Lines for a container value, to be placed as a block (root) or nested under a list item. */
function blockMd(v: Json, key: string, o: ConvertOptions, depth: number): string[] {
	if (depth >= o.maxDepth) return ['- *… nested too deeply to show*']
	if (Array.isArray(v)) {
		if (!v.length) return ['*empty list*']
		const shown = v.slice(0, o.maxItems)
		const more = v.length - shown.length ? [``, `*…and ${v.length - shown.length} more ${v.length - shown.length === 1 ? 'item' : 'items'}*`] : []
		const columns = o.tables ? tableColumns(shown) : null
		if (columns) return [...tableMd(shown, columns, o), ...more]
		if (shown.every(isScalar)) return [...shown.map((x) => `- ${scalarMd(x, key, o, true)}`), ...more]
		const out: string[] = []
		shown.forEach((x, i) => {
			out.push(`- ${itemLabel(x, i)}`)
			out.push(...indent(isScalar(x) ? [`- ${scalarMd(x, key, o, true)}`] : blockMd(x, key, o, depth + 1)))
		})
		return [...out, ...more]
	}
	if (isScalar(v)) return [scalarMd(v, key, o, true)]
	const keys = Object.keys(v)
	if (!keys.length) return ['*empty object*']
	const out: string[] = []
	for (const k of keys) {
		const child = v[k]
		const name = `**${escapeMarkdown(label(k, o))}:**`
		if (isScalar(child)) {
			out.push(`- ${name} ${scalarMd(child, k, o, false)}`)
		} else {
			out.push(`- ${name}`)
			const nested = blockMd(child, k, o, depth + 1)
			// A table or paragraph inside a list item needs a blank line before it and the item's indent.
			out.push(...(nested[0].startsWith('|') || nested[0].startsWith('*') ? ['', ...indent(nested), ''] : indent(nested)))
		}
	}
	return out
}

/** GitHub-flavoured Markdown: bullet lists for objects, tables for flat records. */
export function toMarkdown(value: Json, options: Partial<ConvertOptions> = {}): string {
	const o = { ...DEFAULT_OPTIONS, ...options }
	const lines = blockMd(value, 'value', o, 0)
	return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n'
}
