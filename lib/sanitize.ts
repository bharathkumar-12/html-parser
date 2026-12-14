import DOMPurify from 'dompurify'

/** Second layer of defence: the converters already escape everything, this strips anything unexpected. */
export function sanitize(html: string): string {
	// No DOM on the server, and nothing is rendered there; refuse rather than pass markup through unchecked.
	if (!DOMPurify.isSupported) return ''
	return DOMPurify.sanitize(html, { ADD_ATTR: ['target'] })
}
