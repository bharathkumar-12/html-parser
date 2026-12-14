import { formatJson, MAX_INPUT_CHARS, parseJson } from './json'

export type FetchResult =
	| { ok: true; text: string; label: string }
	| { ok: false; message: string; cancelled?: boolean }

export interface FetchOptions {
	fetchImpl?: typeof fetch
	timeoutMs?: number
	maxChars?: number
	signal?: AbortSignal
}

/**
 * Load a JSON document from a URL, from the browser. It sends a plain GET with no cookies and no
 * custom headers (so it needs no CORS preflight) and never adds credentials: APIs that require an
 * API key cannot be called from a static page without exposing the key, so they are out of scope.
 */
export async function fetchJsonText(input: string, options: FetchOptions = {}): Promise<FetchResult> {
	const { fetchImpl = globalThis.fetch?.bind(globalThis), timeoutMs = 10_000, maxChars = MAX_INPUT_CHARS, signal } = options
	const raw = input.trim()
	if (!raw) return { ok: false, message: 'Enter a URL first.' }

	// "javascript:alert(1)", "mailto:x", "data:..." have a scheme but no "//"; "localhost:3000" is a host and port.
	const scheme = /^([a-z][a-z0-9+.-]*):(?!\d)/i.exec(raw)
	if (scheme && !/^https?$/i.test(scheme[1])) return { ok: false, message: 'Only http and https addresses can be loaded.' }

	let url: URL
	try {
		url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`)
	} catch {
		return { ok: false, message: 'That does not look like a valid URL.' }
	}
	if (url.protocol !== 'http:' && url.protocol !== 'https:') return { ok: false, message: 'Only http and https addresses can be loaded.' }
	if (!fetchImpl) return { ok: false, message: 'This browser cannot fetch from URLs.' }

	const controller = new AbortController()
	let timedOut = false
	const timer = setTimeout(() => {
		timedOut = true
		controller.abort()
	}, timeoutMs)
	const onAbort = () => controller.abort()
	signal?.addEventListener('abort', onAbort)

	try {
		const response = await fetchImpl(url.href, {
			method: 'GET',
			credentials: 'omit',
			referrerPolicy: 'no-referrer',
			headers: { Accept: 'application/json' },
			signal: controller.signal,
		})
		if (!response.ok) {
			const hint = response.status === 401 || response.status === 403 ? ' It may need an API key, which this tool does not send.' : ''
			return { ok: false, message: `The server answered ${response.status}${response.statusText ? ` ${response.statusText}` : ''}.${hint}` }
		}
		const length = Number(response.headers.get('content-length'))
		if (Number.isFinite(length) && length > maxChars) return { ok: false, message: 'That response is larger than 2 MB, which is too big to convert here.' }
		const text = await response.text()
		if (text.length > maxChars) return { ok: false, message: 'That response is larger than 2 MB, which is too big to convert here.' }
		const parsed = parseJson(text)
		if (!parsed.ok) {
			const html = /^\s*<(?:!doctype|html)/i.test(text)
			return { ok: false, message: html ? 'That address returned a web page, not JSON.' : 'That address did not return valid JSON.' }
		}
		// The query string often carries tokens, so it stays out of the label (which is saved in history).
		const label = `${url.host}${url.pathname === '/' ? '' : url.pathname}`.slice(0, 60)
		return { ok: true, text: formatJson(parsed.value), label }
	} catch (error) {
		if (timedOut) return { ok: false, message: `The server took too long to answer (over ${Math.round(timeoutMs / 1000)} s).` }
		if (signal?.aborted || (error instanceof DOMException && error.name === 'AbortError')) return { ok: false, message: 'Cancelled.', cancelled: true }
		return { ok: false, message: 'Could not load that address. Check the URL and your connection. If it is correct, the API may not allow requests from other websites (CORS).' }
	} finally {
		clearTimeout(timer)
		signal?.removeEventListener('abort', onAbort)
	}
}
