import MarkdownIt from 'markdown-it'
import { describe, expect, it } from 'vitest'
import { escapeHtml, escapeMarkdown, humanizeKey, imageUrl, linkUrl, tableColumns, toHtml, toMarkdown } from '../lib/convert'
import { SAMPLES } from '../lib/samples'
import type { Json } from '../lib/json'

const md = new MarkdownIt() // html: false, the default
const textOf = (html: string) =>
	html
		.replace(/<[^>]*>/g, '')
		.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')

const HOSTILE = [
	'<script>alert(1)</script>',
	'<img src=x onerror=alert(1)>',
	'"><svg onload=alert(1)>',
	"' onmouseover='alert(1)",
	'javascript:alert(1)',
	'data:text/html,<script>alert(1)</script>',
	'**bold** _it_ `code` ~~s~~',
	'[link](https://evil.example)',
	'![img](https://evil.example/x.png)',
	'# heading', '> quote', '- dash', '+ plus', '1. one', '2) two',
	'a | b', '\\ backslash', '&amp; &lt; &#35;',
]

describe('humanizeKey', () => {
	it.each([
		['first_name', 'First name'], ['firstName', 'First name'], ['avatarURL', 'Avatar URL'], ['HTTPStatus', 'HTTP status'],
		['id', 'ID'], ['user-id', 'User ID'], ['price_usd', 'Price usd'], ['avatar_url', 'Avatar URL'], ['userID', 'User ID'], ['', '(empty key)'], ['___', '___'], ['a.b', 'A b'],
	])('%s -> %s', (key, expected) => expect(humanizeKey(key)).toBe(expected))
})

describe('URL rules', () => {
	it('links only absolute http(s) URLs', () => {
		expect(linkUrl('https://example.com/a?b=1')).toBe('https://example.com/a?b=1')
		expect(linkUrl('http://example.com')).toBe('http://example.com/')
		for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'file:///etc/passwd', 'ftp://x.test/a', '//evil.test/a', '/relative', 'https://exa mple.com', ' https://example.com', 'see https://example.com'])
			expect(linkUrl(bad), bad).toBeNull()
	})
	it('treats http(s) and same-site paths with an image extension as images', () => {
		expect(imageUrl('https://cdn.test/a/b.PNG?x=1')).toBe('https://cdn.test/a/b.PNG?x=1')
		expect(imageUrl('/samples/avatar-1.svg')).toBe('/samples/avatar-1.svg')
		for (const bad of ['https://cdn.test/page', '/api/users', '//evil.test/a.png', 'javascript:alert(1)//.png', 'data:image/png;base64,AAAA', '/a b.png', '/a"onerror=1.png'])
			expect(imageUrl(bad), bad).toBeNull()
	})
})

describe('toHtml', () => {
	it('renders objects as definition lists, nested', () => {
		const html = toHtml({ first_name: 'Ada', address: { city: 'London' } })
		expect(html).toContain('<dt>First name</dt>\n<dd>Ada</dd>')
		expect(html).toContain('<dt>Address</dt>\n<dd><dl>')
		expect(html).toContain('<dt>City</dt>\n<dd>London</dd>')
	})

	it('keeps raw keys when humanizing is off', () => {
		expect(toHtml({ first_name: 'Ada' }, { humanizeKeys: false })).toContain('<dt>first_name</dt>')
	})

	it('renders an array of flat records as a table with a missing-value dash', () => {
		const html = toHtml([{ id: 1, name: 'A', tags: ['x', 'y'] }, { id: 2, name: 'B' }])
		expect(html).toContain('<table>')
		expect(html).toContain('<th scope="col">ID</th>')
		expect(html).toContain('<td>x, y</td>')
		expect(html).toContain('<td>—</td>')
	})

	it('falls back to lists when the table rules are not met or tables are off', () => {
		expect(toHtml([{ a: { b: 1 } }])).toContain('<ol>')
		expect(toHtml([{ a: 1 }], { tables: false })).toContain('<ol>')
		expect(toHtml([1, 'two'])).toBe('<ul>\n<li>1</li>\n<li>two</li>\n</ul>')
		const wide = Object.fromEntries(Array.from({ length: 13 }, (_, i) => [`k${i}`, i]))
		expect(toHtml([wide])).not.toContain('<table>')
	})

	it('renders scalars distinctly', () => {
		const html = toHtml({ a: null, b: true, c: 3.5, d: '', e: 'x\ny' })
		expect(html).toContain('<em>null</em>')
		expect(html).toContain('<code>true</code>')
		expect(html).toContain('<dd>3.5</dd>')
		expect(html).toContain('<em>empty</em>')
		expect(html).toContain('x<br>\ny')
	})

	it('renders links, and images only when enabled', () => {
		const v = { site: 'https://example.com/x', pic: 'https://cdn.test/a.png' }
		const on = toHtml(v)
		expect(on).toContain('<a href="https://example.com/x" target="_blank" rel="noopener noreferrer nofollow">')
		expect(on).toContain('<img src="https://cdn.test/a.png" alt="Pic" loading="lazy" referrerpolicy="no-referrer">')
		const off = toHtml(v, { images: false })
		expect(off).not.toContain('<img')
		expect(off).toContain('<a href="https://cdn.test/a.png"')
	})

	it('can turn same-site image paths into absolute URLs for exported files', () => {
		const v = { a: '/samples/avatar-1.svg', b: 'https://cdn.test/x.png' }
		expect(toHtml(v)).toContain('src="/samples/avatar-1.svg"')
		const html = toHtml(v, { baseUrl: 'https://tool.test' })
		expect(html).toContain('src="https://tool.test/samples/avatar-1.svg"')
		expect(html).toContain('src="https://cdn.test/x.png"')
		expect(toMarkdown(v, { baseUrl: 'https://tool.test' })).toContain('![A](<https://tool.test/samples/avatar-1.svg>)')
	})

	it('handles empty containers and root scalars', () => {
		expect(toHtml([])).toBe('<em>empty list</em>')
		expect(toHtml({})).toBe('<em>empty object</em>')
		expect(toHtml('hi')).toBe('<p>hi</p>')
		expect(toHtml(null)).toBe('<p><em>null</em></p>')
	})

	it('summarises items beyond the limit and nesting beyond the depth', () => {
		expect(toHtml([1, 2, 3, 4], { maxItems: 2 })).toContain('…and 2 more items')
		expect(toHtml([1, 2], { maxItems: 1 })).toContain('…and 1 more item<')
		expect(toHtml({ a: { b: { c: 1 } } }, { maxDepth: 2 })).toContain('nested too deeply')
	})

	it('never lets a string become markup', () => {
		const allowed = new Set(['dl', 'dt', 'dd', 'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'p', 'em', 'code', 'a', 'img', 'br'])
		for (const s of HOSTILE) {
			for (const doc of [{ [s]: s }, [{ [s]: s }], [s], s] as Json[]) {
				const html = toHtml(doc)
				for (const m of html.matchAll(/<\/?([a-z0-9]+)/gi)) expect(allowed.has(m[1].toLowerCase()), `${m[1]} from ${s}`).toBe(true)
				// every `<` we emit starts a known tag, so no text can open one
				expect(html.replace(/<\/?(?:dl|dt|dd|ul|ol|li|table|thead|tbody|tr|th|td|p|em|code|br|a|img)(?:\s[^<>]*)?>/g, '')).not.toMatch(/[<>]/)
			}
		}
	})

	it('escapes attribute values for links and images', () => {
		const html = toHtml({ u: 'https://example.com/a"onmouseover="x' })
		expect(html).not.toMatch(/href="[^"]*"onmouseover/)
		expect(html).toContain('%22')
	})

	it('renders every bundled sample without throwing', () => {
		for (const s of SAMPLES) {
			expect(toHtml(s.value).length).toBeGreaterThan(20)
			expect(toMarkdown(s.value).length).toBeGreaterThan(20)
		}
	})
})

describe('toMarkdown', () => {
	it('renders objects as bold-key bullets and nests children', () => {
		const out = toMarkdown({ name: 'Ada', address: { city: 'London', geo: { lat: 51.5 } }, tags: ['a', 'b'] })
		expect(out).toBe(['- **Name:** Ada', '- **Address:**', '  - **City:** London', '  - **Geo:**', '    - **Lat:** 51.5', '- **Tags:**', '  - a', '  - b', ''].join('\n'))
	})

	it('renders flat records as a GFM table', () => {
		const out = toMarkdown([{ id: 1, name: 'A|B' }, { id: 2 }])
		expect(out).toBe(['| ID | Name |', '| --- | --- |', '| 1 | A\\|B |', '| 2 | — |', ''].join('\n'))
	})

	it('labels complex array items by a name-like field', () => {
		const out = toMarkdown([{ name: 'Ada', meta: { x: 1 } }, { meta: { x: 2 } }])
		expect(out).toContain('- **Ada**\n  - **Name:** Ada')
		expect(out).toContain('- **Item 2**')
	})

	it('renders into the HTML a reader would expect (markdown-it)', () => {
		const html = md.render(toMarkdown(SAMPLES[2].value))
		expect(html).toContain('<table>')
		expect(html).toContain('<strong>Name:</strong> Northern Goods')
		expect(html).toContain('Oak monitor stand')
		expect(html).not.toContain('<script')
	})

	it('puts a nested table inside its list item', () => {
		const html = md.render(toMarkdown({ users: [{ a: 1 }, { a: 2 }] }))
		expect(html).toMatch(/<li>\s*<p><strong>Users:<\/strong><\/p>\s*<table>/)
	})

	it('shows scalars like the HTML view', () => {
		const out = toMarkdown({ a: null, b: true, c: '', d: [], e: {} })
		expect(out).toContain('- **A:** *null*')
		expect(out).toContain('- **B:** `true`')
		expect(out).toContain('- **C:** *empty*')
		expect(out).toContain('*empty list*')
		expect(out).toContain('*empty object*')
	})

	it('keeps a pipe inside a URL from splitting a table row', () => {
		const out = toMarkdown([{ u: 'https://example.com/a|b' }, { u: 'https://example.com/ok' }])
		const row = out.split('\n')[2]
		expect(row.match(/(?<!\\)\|/g)).toHaveLength(2) // only the row's own two delimiters are bare
		expect(md.render(out)).toContain('<td>')
	})

	it('renders links as autolinks and images as images', () => {
		const out = toMarkdown({ site: 'https://example.com/x', pic: 'https://cdn.test/a b.png'.replace(' ', '%20') })
		expect(out).toContain('- **Site:** <https://example.com/x>')
		expect(out).toContain('- **Pic:** ![Pic](<https://cdn.test/a%20b.png>)')
	})

	it('round-trips hostile text exactly through markdown-it', () => {
		for (const s of HOSTILE) {
			const expected = s.replace(/\s+/g, ' ').trim()
			// as an object value
			const asValue = md.render(toMarkdown({ k: s }, { humanizeKeys: false }))
			expect(textOf(asValue).replace(/\s+/g, ' ').trim(), `object value: ${s}`).toBe(`k: ${expected}`)
			// as a list item
			const asItem = md.render(toMarkdown([s]))
			expect(textOf(asItem).replace(/\s+/g, ' ').trim(), `list item: ${s}`).toBe(expected)
			// as a table cell
			const asCell = md.render(toMarkdown([{ c: s }], { humanizeKeys: false }))
			expect(textOf(asCell).replace(/\s+/g, ' ').trim(), `table cell: ${s}`).toBe(`c ${expected}`)
		}
	})

	it('never produces elements from hostile text', () => {
		for (const s of HOSTILE.filter((x) => !/^https?:/.test(x))) {
			const html = md.render(toMarkdown({ [s]: [s, { [s]: s }] }))
			expect(html).not.toMatch(/<(script|img|svg|iframe|a)\b/i)
		}
	})

	it('collapses newlines so they cannot start new blocks', () => {
		const html = md.render(toMarkdown({ k: 'line one\n# not a heading\n- not a list' }))
		expect(html).not.toMatch(/<h1|<ul>\s*<li>not/)
	})
})

describe('escaping helpers', () => {
	it('escapeHtml covers the five special characters', () => {
		expect(escapeHtml(`<a href="x" title='y'>&</a>`)).toBe('&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;')
	})
	it('escapeMarkdown only guards line starts when asked', () => {
		expect(escapeMarkdown('- x', true)).toBe('\\- x')
		expect(escapeMarkdown('- x', false)).toBe('- x')
		expect(escapeMarkdown('1. x', true)).toBe('1\\. x')
		expect(escapeMarkdown('  spaced   out \n text ')).toBe('spaced out text')
	})
})

describe('tableColumns', () => {
	it('unions keys in first-seen order', () => {
		expect(tableColumns([{ a: 1 }, { b: 2, a: 3 }])).toEqual(['a', 'b'])
	})
	it('rejects mixed, nested, empty and keyless input', () => {
		expect(tableColumns([])).toBeNull()
		expect(tableColumns([{ a: 1 }, 2])).toBeNull()
		expect(tableColumns([{ a: { b: 1 } }])).toBeNull()
		expect(tableColumns([{ a: Array.from({ length: 9 }, (_, i) => i) }])).toBeNull()
		expect(tableColumns([{}])).toBeNull()
	})
})
