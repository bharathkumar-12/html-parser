import { describe, expect, it } from 'vitest'
import { addEntry, MAX_ENTRIES, MAX_ENTRY_CHARS, MAX_TOTAL_CHARS, normalizeHistory, removeEntry, timeAgo, type HistoryEntry } from '../lib/history'
import { buildHtmlDocument, safeFileName } from '../lib/exportDoc'

const e = (id: string, text: string, at = 1): HistoryEntry => ({ id, label: id, text, at })

describe('history', () => {
	it('puts the newest first and replaces an entry with the same text', () => {
		let list = addEntry([], e('a', '{"a":1}', 1))
		list = addEntry(list, e('b', '{"b":2}', 2))
		list = addEntry(list, e('c', '{"a":1}', 3))
		expect(list.map((x) => x.id)).toEqual(['c', 'b'])
	})
	it('ignores blank and oversized documents', () => {
		expect(addEntry([], e('a', '   '))).toEqual([])
		expect(addEntry([], e('a', 'x'.repeat(MAX_ENTRY_CHARS + 1)))).toEqual([])
	})
	it('caps the number of entries and the total size', () => {
		let list: HistoryEntry[] = []
		for (let i = 0; i < MAX_ENTRIES + 5; i++) list = addEntry(list, e(`id${i}`, `{"n":${i}}`, i))
		expect(list).toHaveLength(MAX_ENTRIES)
		expect(list[0].id).toBe(`id${MAX_ENTRIES + 4}`)
		let big: HistoryEntry[] = []
		for (let i = 0; i < 8; i++) big = addEntry(big, e(`b${i}`, `${i}`.padEnd(MAX_ENTRY_CHARS, 'x'), i))
		expect(big.reduce((n, x) => n + x.text.length, 0)).toBeLessThanOrEqual(MAX_TOTAL_CHARS)
		expect(big[0].id).toBe('b7')
	})
	it('removes by id', () => {
		expect(removeEntry([e('a', '1'), e('b', '2')], 'a').map((x) => x.id)).toEqual(['b'])
	})
	it('drops malformed stored entries instead of throwing', () => {
		expect(normalizeHistory(null)).toEqual([])
		expect(normalizeHistory('x')).toEqual([])
		const out = normalizeHistory([{ id: 'a', label: 'L', text: 't', at: 5 }, { id: 1 }, null, { id: 'b', label: 'L', text: 't', at: 'no' }])
		expect(out).toHaveLength(1)
	})
	it('words times plainly', () => {
		const now = 1_000_000_000
		expect(timeAgo(now - 5_000, now)).toBe('just now')
		expect(timeAgo(now - 5 * 60_000, now)).toBe('5 min ago')
		expect(timeAgo(now - 3 * 3_600_000, now)).toBe('3 h ago')
		expect(timeAgo(now + 5_000, now)).toBe('just now')
	})
})

describe('export', () => {
	it('builds a standalone document and escapes the title', () => {
		const doc = buildHtmlDocument('<p>x</p>', 'A <b>title</b>', 'body{margin:0}')
		expect(doc.startsWith('<!doctype html>')).toBe(true)
		expect(doc).toContain('<title>A &lt;b&gt;title&lt;/b&gt;</title>')
		expect(doc).toContain('<main class="doc">\n<p>x</p>\n</main>')
		expect(doc).not.toMatch(/<link|<script|https?:\/\//)
	})
	it('makes safe file names', () => {
		expect(safeFileName('Team Directory (v2)!', 'html')).toBe('team-directory-v2.html')
		expect(safeFileName('../../etc/passwd', 'md')).toBe('etc-passwd.md')
		expect(safeFileName('???', 'md')).toBe('converted.md')
	})
})
