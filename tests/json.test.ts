import { describe, expect, it } from 'vitest'
import { describeParseError, describeSummary, formatBytes, formatJson, locate, minifyJson, offsetOf, parseJson, sortKeys, summarize } from '../lib/json'

describe('parseJson', () => {
	it('parses valid JSON of every kind', () => {
		for (const text of ['{"a":1}', '[1,2]', '"x"', '3', 'true', 'null']) expect(parseJson(text).ok).toBe(true)
	})

	it('reports a line and column for a real syntax error', () => {
		const text = '{\n  "a": 1,\n  "b": 2,\n}'
		const r = parseJson(text)
		expect(r.ok).toBe(false)
		if (!r.ok) {
			expect(r.line).toBe(4)
			expect(r.column).toBeGreaterThan(0)
			expect(r.offset).not.toBeNull()
			expect(text.slice(r.offset!)).toMatch(/^\}?$/)
			expect(r.message).not.toMatch(/position|line \d/i)
		}
	})

	it('locates an unexpected end of input at the end of the text', () => {
		const text = '{"a": [1, 2'
		const r = parseJson(text)
		expect(r.ok).toBe(false)
		if (!r.ok) expect(r.offset).toBe(text.length)
	})

	it('rejects values JSON does not allow', () => {
		for (const text of ["{'a':1}", '{a:1}', '[1,]', 'undefined', '{"a":NaN}', '// comment\n{}']) expect(parseJson(text).ok).toBe(false)
	})
})

describe('describeParseError (engine message formats)', () => {
	const text = '{\n  "a": 1\n  "b": 2\n}'
	it('V8 with position and line/column', () => {
		const r = describeParseError(text, new SyntaxError("Expected ',' or '}' after property value in JSON at position 13 (line 3 column 3)"))
		expect(r).toMatchObject({ offset: 13, line: 3, column: 3, message: "Expected ',' or '}' after property value in JSON" })
	})
	it('V8 with only a position derives line and column', () => {
		const r = describeParseError(text, new SyntaxError("Unexpected token 'b' in JSON at position 13"))
		expect(r).toMatchObject({ offset: 13, line: 3, column: 3 })
	})
	it('Firefox line/column wording derives the offset', () => {
		const r = describeParseError(text, new SyntaxError("JSON.parse: expected ',' or '}' after property value in object at line 3 column 3 of the JSON data"))
		expect(r).toMatchObject({ line: 3, column: 3, offset: 13, message: "expected ',' or '}' after property value in object" })
	})
	it('Safari gives no position and none is invented', () => {
		const r = describeParseError(text, new SyntaxError("JSON Parse error: Expected '}'"))
		expect(r).toMatchObject({ line: null, column: null, offset: null, message: "Expected '}'" })
	})
	it('never throws on a non-Error value', () => {
		expect(describeParseError('x', 'boom').message).toBe('boom')
	})
})

describe('locate / offsetOf', () => {
	const t = 'ab\ncd\n\nef'
	it('are inverses for positions inside the text', () => {
		for (let i = 0; i <= t.length; i++) {
			const { line, column } = locate(t, i)
			expect(offsetOf(t, line, column)).toBe(i)
		}
	})
	it('clamps and rejects out-of-range input', () => {
		expect(locate(t, 999)).toEqual(locate(t, t.length))
		expect(offsetOf(t, 99, 1)).toBeNull()
		expect(offsetOf(t, 0, 1)).toBeNull()
	})
})

describe('format, minify, sort', () => {
	it('formats with two spaces and minifies without whitespace', () => {
		expect(formatJson({ a: [1] })).toBe('{\n  "a": [\n    1\n  ]\n}')
		expect(minifyJson({ a: [1, { b: 2 }] })).toBe('{"a":[1,{"b":2}]}')
	})
	it('sorts keys at every depth and keeps array order', () => {
		const sorted = sortKeys({ b: 1, a: { d: 1, c: [{ z: 1, y: 2 }, 3] } })
		expect(JSON.stringify(sorted)).toBe('{"a":{"c":[{"y":2,"z":1},3],"d":1},"b":1}')
	})
	it('treats a "__proto__" key as data', () => {
		const input = JSON.parse('{"b":1,"__proto__":{"x":1},"a":2}')
		const sorted = sortKeys(input) as Record<string, unknown>
		expect(Object.keys(sorted)).toEqual(['__proto__', 'a', 'b'])
		expect(Object.getPrototypeOf(sorted)).toBe(Object.prototype)
		expect(({} as Record<string, unknown>).x).toBeUndefined()
	})
})

describe('summarize', () => {
	it('describes containers and scalars', () => {
		expect(summarize({ a: 1, b: [1, 2, { c: 3 }] })).toEqual({ kind: 'object', size: 2, depth: 3, nodes: 7 })
		expect(summarize([])).toEqual({ kind: 'array', size: 0, depth: 1, nodes: 1 })
		expect(summarize('x')).toEqual({ kind: 'string', size: 0, depth: 0, nodes: 1 })
		expect(summarize(null).kind).toBe('null')
	})
})

describe('formatBytes', () => {
	it('scales units', () => {
		expect(formatBytes(512)).toBe('512 B')
		expect(formatBytes(1500)).toBe('1.5 KB')
		expect(formatBytes(25_000)).toBe('25 KB')
		expect(formatBytes(2_400_000)).toBe('2.4 MB')
	})
})

describe('describeSummary', () => {
	it('reads naturally', () => {
		expect(describeSummary(summarize([{ a: 1 }, { a: 2 }]), 1500)).toBe('Array · 2 items · 2 levels · 1.5 KB')
		expect(describeSummary(summarize({ a: 1 }), 9)).toBe('Object · 1 key · 9 B')
		expect(describeSummary(summarize('x'), 3)).toBe('String · 3 B')
		expect(describeSummary(summarize(null), 4)).toBe('null · 4 B')
	})
})
