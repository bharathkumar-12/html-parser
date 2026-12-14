import { describe, expect, it, vi } from 'vitest'
import { fetchJsonText } from '../lib/fetchJson'
import { renderMarkdown } from '../lib/markdownRender'
import { hasArrayLongerThan } from '../lib/json'

const ok = (body: string, init: ResponseInit = {}) => new Response(body, { status: 200, ...init })
const fake = (impl: (url: string, init: RequestInit) => Promise<Response>) => vi.fn(impl) as unknown as typeof fetch

describe('fetchJsonText', () => {
	it('returns pretty-printed JSON and a label without the query string', async () => {
		const f = fake(async () => ok('{"a":[1,2]}'))
		const r = await fetchJsonText('https://api.example.com/v1/users?token=SECRET', { fetchImpl: f })
		expect(r).toEqual({ ok: true, text: '{\n  "a": [\n    1,\n    2\n  ]\n}', label: 'api.example.com/v1/users' })
		const [url, init] = (f as any).mock.calls[0]
		expect(url).toBe('https://api.example.com/v1/users?token=SECRET')
		expect(init).toMatchObject({ method: 'GET', credentials: 'omit', referrerPolicy: 'no-referrer', headers: { Accept: 'application/json' } })
		expect(Object.keys(init.headers)).toEqual(['Accept']) // no custom header, so no CORS preflight and no keys
	})

	it('adds https:// to a bare host and drops a root path from the label', async () => {
		const f = fake(async () => ok('[]'))
		const r = await fetchJsonText('api.example.com', { fetchImpl: f })
		expect((f as any).mock.calls[0][0]).toBe('https://api.example.com/')
		expect(r).toMatchObject({ ok: true, label: 'api.example.com' })
	})

	it('refuses other schemes and bad input without calling fetch', async () => {
		const f = fake(async () => ok('{}'))
		for (const bad of ['', '   ', 'javascript:alert(1)', 'JAVASCRIPT:alert(1)', 'data:text/html,hi', 'mailto:a@b.c', 'file:///etc/passwd', 'ftp://example.com/a', 'http://']) {
			const r = await fetchJsonText(bad, { fetchImpl: f })
			expect(r.ok, bad).toBe(false)
		}
		expect(f).not.toHaveBeenCalled()
	})

	it('says why a scheme was refused, and still accepts host:port', async () => {
		expect(await fetchJsonText('javascript:alert(1)', { fetchImpl: fake(async () => ok('{}')) })).toEqual({ ok: false, message: 'Only http and https addresses can be loaded.' })
		const f = fake(async () => ok('{}'))
		expect((await fetchJsonText('localhost:3000/data', { fetchImpl: f })).ok).toBe(true)
		expect((f as any).mock.calls[0][0]).toBe('https://localhost:3000/data')
		expect((await fetchJsonText('HTTP://Example.com/x', { fetchImpl: f })).ok).toBe(true)
	})

	it('explains HTTP errors, with a hint for auth failures', async () => {
		const r404 = await fetchJsonText('https://x.test/a', { fetchImpl: fake(async () => new Response('', { status: 404, statusText: 'Not Found' })) })
		expect(r404).toEqual({ ok: false, message: 'The server answered 404 Not Found.' })
		const r401 = await fetchJsonText('https://x.test/a', { fetchImpl: fake(async () => new Response('', { status: 401 })) })
		expect(r401.ok === false && r401.message).toMatch(/API key/)
	})

	it('tells a web page from invalid JSON', async () => {
		const html = await fetchJsonText('https://x.test/a', { fetchImpl: fake(async () => ok('<!DOCTYPE html><html></html>')) })
		expect(html).toEqual({ ok: false, message: 'That address returned a web page, not JSON.' })
		const bad = await fetchJsonText('https://x.test/a', { fetchImpl: fake(async () => ok('{oops')) })
		expect(bad).toEqual({ ok: false, message: 'That address did not return valid JSON.' })
	})

	it('rejects oversized responses by header and by body', async () => {
		const byHeader = await fetchJsonText('https://x.test/a', { maxChars: 10, fetchImpl: fake(async () => ok('{}', { headers: { 'content-length': '999' } })) })
		expect(byHeader.ok).toBe(false)
		const byBody = await fetchJsonText('https://x.test/a', { maxChars: 10, fetchImpl: fake(async () => ok('[' + '1,'.repeat(20) + '1]')) })
		expect(byBody.ok).toBe(false)
	})

	it('reports a network or CORS failure in plain words', async () => {
		const r = await fetchJsonText('https://x.test/a', { fetchImpl: fake(async () => { throw new TypeError('Failed to fetch') }) })
		expect(r.ok === false && r.message).toMatch(/CORS/)
	})

	it('times out and can be cancelled', async () => {
		const hang = fake((_u, init) => new Promise((_res, rej) => init.signal!.addEventListener('abort', () => rej(new DOMException('Aborted', 'AbortError')))))
		const slow = await fetchJsonText('https://x.test/a', { fetchImpl: hang, timeoutMs: 20 })
		expect(slow).toEqual({ ok: false, message: 'The server took too long to answer (over 0 s).' })
		const ctl = new AbortController()
		const pending = fetchJsonText('https://x.test/a', { fetchImpl: hang, signal: ctl.signal, timeoutMs: 5000 })
		ctl.abort()
		expect(await pending).toEqual({ ok: false, message: 'Cancelled.', cancelled: true })
	})
})

describe('renderMarkdown', () => {
	it('opens links safely and lazy-loads images', () => {
		const html = renderMarkdown('<https://example.com/x> ![alt](<https://cdn.test/a.png>)')
		expect(html).toContain('target="_blank"')
		expect(html).toContain('rel="noopener noreferrer nofollow"')
		expect(html).toContain('loading="lazy"')
		expect(html).toContain('referrerpolicy="no-referrer"')
	})
	it('never renders raw HTML or unsafe links', () => {
		const html = renderMarkdown('<script>alert(1)</script> <img src=x onerror=alert(1)> [x](javascript:alert(1))')
		expect(html).not.toMatch(/<script|<img|href="javascript/i)
	})
})

describe('hasArrayLongerThan', () => {
	it('looks at every depth', () => {
		expect(hasArrayLongerThan([1, 2, 3], 2)).toBe(true)
		expect(hasArrayLongerThan({ a: { b: [[1], [1, 2, 3]] } }, 2)).toBe(true)
		expect(hasArrayLongerThan({ a: [1, 2] }, 2)).toBe(false)
		expect(hasArrayLongerThan('x', 0)).toBe(false)
	})
})
