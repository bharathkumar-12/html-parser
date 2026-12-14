export interface Toast {
	id: number
	message: string
	tone: 'info' | 'error'
	action: { label: string; run: () => void } | null
}

let counter = 0
let timer: ReturnType<typeof setTimeout> | undefined

/** One toast at a time. Errors stay a little longer and are announced as alerts by the host. */
export function useToast() {
	const toast = useState<Toast | null>('toast', () => null)

	function dismiss() {
		clearTimeout(timer)
		toast.value = null
	}

	function show(message: string, options: { action?: Toast['action']; tone?: Toast['tone'] } = {}) {
		clearTimeout(timer)
		const tone = options.tone ?? 'info'
		toast.value = { id: ++counter, message, tone, action: options.action ?? null }
		timer = setTimeout(dismiss, options.action ? 7000 : tone === 'error' ? 6000 : 3500)
	}

	return { toast, show, dismiss }
}
