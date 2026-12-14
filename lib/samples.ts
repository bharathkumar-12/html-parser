import type { Json } from './json'

export interface Sample {
	id: string
	name: string
	blurb: string
	value: Json
}

const avatar = (n: number) => `/samples/avatar-${n}.svg`

export const SAMPLES: Sample[] = [
	{
		id: 'team',
		name: 'Team directory',
		blurb: 'An array of flat records: renders as a table, with avatars and links.',
		value: [
			{ id: 1, first_name: 'Amara', last_name: 'Okafor', role: 'Design lead', email: 'amara@example.com', active: true, avatar: avatar(1), profile: 'https://example.com/people/amara' },
			{ id: 2, first_name: 'Jonas', last_name: 'Lindqvist', role: 'Frontend engineer', email: 'jonas@example.com', active: true, avatar: avatar(2), profile: 'https://example.com/people/jonas' },
			{ id: 3, first_name: 'Mei', last_name: 'Tanaka', role: 'Content strategist', email: 'mei@example.com', active: false, avatar: avatar(3), profile: 'https://example.com/people/mei' },
			{ id: 4, first_name: 'Rafael', last_name: 'Duarte', role: 'Data analyst', email: 'rafael@example.com', active: true, avatar: avatar(4), profile: null },
		],
	},
	{
		id: 'posts',
		name: 'Blog posts',
		blurb: 'Records with tag lists, dates and text containing Markdown and HTML characters.',
		value: {
			blog: 'Field Notes',
			updated: '2026-03-02',
			posts: [
				{ title: 'Why *italic* titles need escaping', author: 'Mei Tanaka', published: '2026-02-11', tags: ['markdown', 'escaping'], url: 'https://example.com/notes/escaping', excerpt: 'Underscores_like_this and | pipes | should survive a table.' },
				{ title: 'A guide to <b>HTML</b> in JSON', author: 'Jonas Lindqvist', published: '2026-02-19', tags: ['html', 'json', 'security'], url: 'https://example.com/notes/html-in-json', excerpt: 'Values are text, not markup, so tags are shown rather than run.' },
				{ title: 'Shipping a weekly digest', author: 'Amara Okafor', published: '2026-03-01', tags: ['automation'], url: 'https://example.com/notes/digest', excerpt: 'Pull posts from a feed, convert them, and publish.' },
			],
		},
	},
	{
		id: 'catalog',
		name: 'Product catalog',
		blurb: 'Nested objects and arrays: categories containing products with variants.',
		value: {
			store: { name: 'Northern Goods', currency: 'EUR', open_24_7: false },
			categories: [
				{
					name: 'Desk',
					products: [
						{ sku: 'DK-100', title: 'Oak monitor stand', price: 79.9, in_stock: true, variants: [{ colour: 'natural', stock: 14 }, { colour: 'walnut', stock: 0 }] },
						{ sku: 'DK-220', title: 'Felt cable tray', price: 24, in_stock: true, variants: [{ colour: 'grey', stock: 40 }] },
					],
				},
				{ name: 'Lighting', products: [{ sku: 'LT-050', title: 'Brass reading lamp', price: 129, in_stock: false, variants: [] }] },
			],
		},
	},
	{
		id: 'config',
		name: 'App configuration',
		blurb: 'Deeply nested settings with booleans, numbers, nulls and empty values.',
		value: {
			appName: 'Atlas',
			version: '3.4.1',
			debug: false,
			server: { host: 'localhost', port: 8080, tls: { enabled: true, certificate: null, protocols: ['TLSv1.2', 'TLSv1.3'] } },
			featureFlags: { newDashboard: true, betaExport: false, experiments: [] },
			limits: { maxUploadMb: 25, rateLimit: { perMinute: 120, burst: 30 } },
			notes: '',
		},
	},
	{
		id: 'escaping',
		name: 'Escaping test',
		blurb: 'Hostile strings. Each should appear as plain text and never run.',
		value: {
			script: '<script>alert("xss")</script>',
			image_handler: '<img src=x onerror=alert(1)>',
			js_link: 'javascript:alert(1)',
			data_link: 'data:text/html,<script>alert(1)</script>',
			markdown: '**not bold** _not italic_ [not a link](https://example.com) `not code`',
			table_breaker: 'a | b | c',
			heading: '# not a heading',
			entity: '&lt;already escaped&gt; &amp; &#35;',
			quotes: `"double" and 'single'`,
			multiline: 'line one\nline two',
		},
	},
]

export const sampleText = (s: Sample) => JSON.stringify(s.value, null, 2)
