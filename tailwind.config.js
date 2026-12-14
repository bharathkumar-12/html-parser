const colors = require('./tailwind.colors.cjs')

/** @type {import('tailwindcss').Config} */
module.exports = {
	theme: {
		extend: {
			colors,
			fontFamily: {
				headline: ['"Inter Variable"', 'system-ui', 'sans-serif'],
				body: ['"Inter Variable"', 'system-ui', 'sans-serif'],
				label: ['"Inter Variable"', 'system-ui', 'sans-serif'],
				mono: ['ui-monospace', '"SF Mono"', 'Menlo', 'Consolas', '"Liberation Mono"', 'monospace'],
			},
			borderRadius: {
				DEFAULT: '0.25rem',
				md: '0.75rem',
				lg: '0.5rem',
				xl: '1.5rem',
				full: '9999px',
			},
			boxShadow: {
				ambient: '0 1px 2px rgb(26 28 29 / 0.04), 0 8px 32px rgb(26 28 29 / 0.06)',
			},
		},
	},
	plugins: [],
	content: [
		'./components/**/*.{js,vue,ts}',
		'./layouts/**/*.vue',
		'./pages/**/*.vue',
		'./plugins/**/*.{js,ts}',
		'./app.vue',
		'./error.vue',
	],
}
