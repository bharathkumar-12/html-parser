import { addEntry, normalizeHistory, removeEntry, type HistoryEntry } from '~/lib/history'
import { readStored, writeStored } from '~/lib/storage'

/** Recently converted documents, kept in this browser only. */
export function useHistory() {
	const entries = useState<HistoryEntry[]>('history', () => [])

	function persist() {
		// If storage is full, drop the oldest entries until it fits.
		let list = entries.value
		while (list.length && !writeStored('history', list)) list = list.slice(0, -1)
		if (list.length !== entries.value.length) entries.value = list
	}

	return {
		entries,
		load() {
			entries.value = normalizeHistory(readStored('history', []))
		},
		add(text: string, label: string) {
			const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
			const next = addEntry(entries.value, { id, label, text, at: Date.now() })
			if (next === entries.value) return
			entries.value = next
			persist()
		},
		remove(id: string) {
			entries.value = removeEntry(entries.value, id)
			persist()
		},
		/** Replace the whole list (clear, and Undo of clear). */
		replace(list: HistoryEntry[]) {
			entries.value = list
			persist()
		},
	}
}
