// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
	compatibilityDate: '2024-04-03',
	devtools: { enabled: true },
	postcss: {
		plugins: {
			tailwindcss: {},
			autoprefixer: {},
		},
	},
	css: ['@fontsource-variable/inter', '~/assets/css/main.css', '~/assets/css/doc.css'],
	app: {
		head: {
			htmlAttrs: { lang: 'en' },
			title: 'JSON Atelier',
			meta: [
				{ name: 'description', content: 'Turn JSON into clean HTML or Markdown in your browser. Paste, open a file or load a URL; copy or download the result. Nothing is uploaded.' },
				{ name: 'theme-color', content: '#f9f9fb' },
			],
			link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
		},
	},
})
