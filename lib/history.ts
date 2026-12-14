// Pure helpers for the "recent documents" list. Storage lives in composables/useHistory.ts.

export interface HistoryEntry {
	id: string
	label: string
	text: string
	/** epoch ms */
	at: number
}

export const MAX_ENTRIES = 12
/** A single document bigger than this is not remembered (localStorage is small). */
export const MAX_ENTRY_CHARS = 150_000
export const MAX_TOTAL_CHARS = 600_000

/** Add or refresh an entry: newest first, same text replaces the old copy, limits enforced. */
export function addEntry(list: HistoryEntry[], entry: HistoryEntry): HistoryEntry[] {
	if (!entry.text.trim() || entry.text.length > MAX_ENTRY_CHARS) return list
	const next = [entry, ...list.filter((e) => e.text !== entry.text)].slice(0, MAX_ENTRIES)
	let total = 0
	return next.filter((e, i) => (total += e.text.length) <= MAX_TOTAL_CHARS || i === 0)
}

export const removeEntry = (list: HistoryEntry[], id: string) => list.filter((e) => e.id !== id)

/** Keep only well-formed entries from whatever was in storage. */
export function normalizeHistory(raw: unknown): HistoryEntry[] {
	if (!Array.isArray(raw)) return []
	const out: HistoryEntry[] = []
	for (const e of raw) {
		if (e && typeof e === 'object' && typeof e.id === 'string' && typeof e.label === 'string' && typeof e.text === 'string' && typeof e.at === 'number' && Number.isFinite(e.at)) {
			out.push({ id: e.id, label: e.label.slice(0, 80), text: e.text, at: e.at })
		}
	}
	return out.slice(0, MAX_ENTRIES)
}

/** "just now", "5 min ago", "3 h ago", then a date. */
export function timeAgo(at: number, now: number): string {
	const s = Math.max(0, Math.round((now - at) / 1000))
	if (s < 45) return 'just now'
	if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min ago`
	if (s < 86_400) return `${Math.round(s / 3600)} h ago`
	return new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}
