import MarkdownIt from 'markdown-it'

// Raw HTML in the Markdown is never rendered (html: false), unsafe link schemes are refused by
// markdown-it itself, and links and images get the same safe attributes as the HTML output.
const md = new MarkdownIt({ html: false, linkify: false, typographer: false })

const render = (tokens: any[], idx: number, options: any, _env: unknown, self: any) => self.renderToken(tokens, idx, options)

const linkOpen = md.renderer.rules.link_open || render
md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
	tokens[idx].attrSet('target', '_blank')
	tokens[idx].attrSet('rel', 'noopener noreferrer nofollow')
	return linkOpen(tokens, idx, options, env, self)
}

const image = md.renderer.rules.image || render
md.renderer.rules.image = (tokens, idx, options, env, self) => {
	tokens[idx].attrSet('loading', 'lazy')
	tokens[idx].attrSet('referrerpolicy', 'no-referrer')
	return image(tokens, idx, options, env, self)
}

export const renderMarkdown = (source: string): string => md.render(source)
