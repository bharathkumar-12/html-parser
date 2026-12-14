// localStorage with a try/catch around everything: private mode, quota and corrupt JSON must not break the app.
const PREFIX = 'json-atelier:v1:'

export function readStored<T>(key: string, fallback: T): T {
	try {
		const raw = localStorage.getItem(PREFIX + key)
		return raw === null ? fallback : (JSON.parse(raw) as T)
	} catch {
		return fallback
	}
}

export function writeStored(key: string, value: unknown): boolean {
	try {
		localStorage.setItem(PREFIX + key, JSON.stringify(value))
		return true
	} catch {
		return false
	}
}
