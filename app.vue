<script setup lang="ts">
import docCss from '~/assets/css/doc.css?raw'
import { DEFAULT_OPTIONS, toHtml, toMarkdown, type ConvertOptions } from '~/lib/convert'
import { buildHtmlDocument, safeFileName } from '~/lib/exportDoc'
import { describeSummary, formatJson, hasArrayLongerThan, MAX_INPUT_CHARS, minifyJson, parseJson, sortKeys, summarize, type EditorStatus, type ParseResult } from '~/lib/json'
import { renderMarkdown } from '~/lib/markdownRender'
import { sanitize } from '~/lib/sanitize'
import { SAMPLES, sampleText } from '~/lib/samples'
import { readStored, writeStored } from '~/lib/storage'

const PREVIEW_ITEMS = 200

const history = useHistory()
const { toast, show, dismiss } = useToast()

const ready = ref(false)
const text = ref('') // what the textarea holds
const settled = ref('') // `text`, a moment after typing stops: what gets parsed and converted
const source = ref('Pasted JSON')
const format = ref<'html' | 'markdown'>('html')
const view = ref<'rendered' | 'source'>('rendered')
const options = ref({ humanizeKeys: true, images: true, tables: true })

const editor = ref<{ jumpTo: (offset: number) => void } | null>(null)
const historyDialog = ref<{ open: () => void; close: () => void } | null>(null)
const sampleSelect = ref<HTMLSelectElement | null>(null)

// ---------- parsing ----------
const parsed = computed<ParseResult | null>(() => {
	if (!ready.value || !settled.value.trim()) return null
	if (settled.value.length > MAX_INPUT_CHARS) return { ok: false, message: 'This is larger than 2 MB, which is too big to convert in the browser', line: null, column: null, offset: null }
	return parseJson(settled.value)
})

const status = computed<EditorStatus>(() => {
	const p = parsed.value
	if (!p) return { kind: 'empty' }
	if (!p.ok) return { kind: 'invalid', message: p.message, line: p.line, column: p.column, offset: p.offset }
	return { kind: 'valid', summary: describeSummary(summarize(p.value), settled.value.length) }
})

const outputState = computed(() => (!ready.value ? 'loading' : !parsed.value ? 'empty' : parsed.value.ok ? 'ok' : 'invalid'))
const errorInfo = computed(() => (status.value.kind === 'invalid' ? status.value : null))

// ---------- conversion ----------
const convertOptions = (extra: Partial<ConvertOptions> = {}): ConvertOptions => ({ ...DEFAULT_OPTIONS, ...options.value, ...extra })

const preview = computed(() => {
	const p = parsed.value
	if (!p?.ok) return { html: '', source: '' }
	const o = convertOptions({ maxItems: PREVIEW_ITEMS })
	if (format.value === 'html') {
		const html = sanitize(toHtml(p.value, o))
		return { html, source: html }
	}
	const md = toMarkdown(p.value, o)
	return { html: sanitize(renderMarkdown(md)), source: md }
})
const cutAt = computed(() => (parsed.value?.ok && hasArrayLongerThan(parsed.value.value, PREVIEW_ITEMS) ? PREVIEW_ITEMS : 0))

/** The complete output (no list cut-off), for Copy and Download. */
function fullOutput(): { content: string; ext: 'html' | 'md'; mime: string } | null {
	const p = parsed.value
	if (!p?.ok) return null
	if (format.value === 'markdown') return { content: toMarkdown(p.value, convertOptions({ baseUrl: location.origin })), ext: 'md', mime: 'text/markdown' }
	const fragment = sanitize(toHtml(p.value, convertOptions({ baseUrl: location.origin })))
	return { content: buildHtmlDocument(fragment, source.value, docCss), ext: 'html', mime: 'text/html' }
}

async function copy() {
	const p = parsed.value
	if (!p?.ok) return
	// Copy what the Source view shows, but complete: a fragment for HTML, not a whole page.
	const out = format.value === 'html' ? sanitize(toHtml(p.value, convertOptions({ baseUrl: location.origin }))) : toMarkdown(p.value, convertOptions({ baseUrl: location.origin }))
	try {
		await navigator.clipboard.writeText(out)
		show(format.value === 'html' ? 'HTML copied to the clipboard' : 'Markdown copied to the clipboard')
	} catch {
		show('Could not copy. Select the text in Source view and copy it by hand.', { tone: 'error' })
	}
}

function download() {
	const out = fullOutput()
	if (!out) return
	const url = URL.createObjectURL(new Blob([out.content], { type: `${out.mime};charset=utf-8` }))
	const a = document.createElement('a')
	a.href = url
	a.download = safeFileName(source.value, out.ext)
	document.body.appendChild(a)
	a.click()
	a.remove()
	setTimeout(() => URL.revokeObjectURL(url), 1000)
	show(`Downloaded ${a.download}`)
}

// ---------- editing ----------
let settleTimer: ReturnType<typeof setTimeout> | undefined
let historyTimer: ReturnType<typeof setTimeout> | undefined
let recordable = false

function setText(next: string, label: string, record: boolean) {
	text.value = next
	settled.value = next
	source.value = label
	recordable = record
	scheduleHistory()
}

function onInput(value: string) {
	text.value = value
	if (!/^(Pasted|Edited)/.test(source.value)) source.value = `Edited ${source.value}`
	recordable = true
	clearTimeout(settleTimer)
	settleTimer = setTimeout(() => (settled.value = text.value), value.length > 20_000 ? 250 : 80)
	scheduleHistory()
}

function scheduleHistory() {
	clearTimeout(historyTimer)
	historyTimer = setTimeout(() => {
		if (recordable && parsed.value?.ok) history.add(settled.value, source.value)
	}, 1200)
}

function transform(fn: (v: any) => string, message: string) {
	const p = parsed.value
	if (!p?.ok) return
	setText(fn(p.value), source.value, true)
	show(message)
}
const doFormat = () => transform((v) => formatJson(v), 'Formatted with two-space indent')
const doMinify = () => transform((v) => minifyJson(v), 'Minified')
const doSort = () => transform((v) => formatJson(sortKeys(v)), 'Keys sorted alphabetically')

function clearEditor() {
	const previous = { text: text.value, label: source.value }
	setText('', 'Pasted JSON', false)
	show('Input cleared', { action: { label: 'Undo', run: () => setText(previous.text, previous.label, false) } })
}

function loadSample(id: string) {
	const s = SAMPLES.find((x) => x.id === id)
	if (!s) return
	setText(sampleText(s), s.name, false)
	show(`Loaded sample: ${s.name}`)
}

function onSampleChange(event: Event) {
	const select = event.target as HTMLSelectElement
	if (select.value) loadSample(select.value)
	select.value = '' // so choosing the same sample again works
}

async function loadFile(file: File) {
	if (file.size > MAX_INPUT_CHARS) return show(`${file.name} is larger than 2 MB, which is too big to convert here.`, { tone: 'error' })
	try {
		setText(await file.text(), file.name, true)
		show(`Opened ${file.name}`)
	} catch {
		show(`Could not read ${file.name}.`, { tone: 'error' })
	}
}

function onFetched(payload: { text: string; label: string }) {
	setText(payload.text, payload.label, true)
	show(`Loaded ${payload.label}`)
}

// ---------- history ----------
function restore(id: string) {
	const entry = history.entries.value.find((e) => e.id === id)
	if (!entry) return
	setText(entry.text, entry.label, false)
	show(`Restored ${entry.label}`)
}

// ---------- persistence ----------
watch([format, view, options], () => ready.value && writeStored('options', { format: format.value, view: view.value, ...options.value }), { deep: true })

onMounted(() => {
	const saved = readStored<Record<string, unknown>>('options', {})
	if (saved.format === 'html' || saved.format === 'markdown') format.value = saved.format
	if (saved.view === 'rendered' || saved.view === 'source') view.value = saved.view
	for (const k of ['humanizeKeys', 'images', 'tables'] as const) if (typeof saved[k] === 'boolean') options.value[k] = saved[k] as boolean

	history.load()
	const last = history.entries.value[0]
	if (last) setText(last.text, last.label, false)
	else setText(sampleText(SAMPLES[0]), SAMPLES[0].name, false)
	ready.value = true
})

onBeforeUnmount(() => {
	clearTimeout(settleTimer)
	clearTimeout(historyTimer)
})
</script>

<template>
	<div class="min-h-screen bg-surface font-body text-on-surface">
		<a href="#main" class="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-on-primary">Skip to the converter</a>

		<header class="sticky top-0 z-40 bg-surface/85 backdrop-blur-xl">
			<div class="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6">
				<div class="flex items-center gap-2.5">
					<span class="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-on-primary"><AppIcon name="braces" :size="18" /></span>
					<span class="whitespace-nowrap text-lg font-semibold tracking-tight">JSON Atelier</span>
				</div>
				<div class="flex min-w-0 items-center gap-2">
					<div class="relative min-w-0">
						<label for="sample-select" class="sr-only">Load a sample document</label>
						<select id="sample-select" ref="sampleSelect" class="field !min-h-10 w-full min-w-0 cursor-pointer !pr-8 font-medium" @change="onSampleChange">
							<option value="" selected disabled>Samples</option>
							<option v-for="s in SAMPLES" :key="s.id" :value="s.id">{{ s.name }}</option>
						</select>
					</div>
					<button type="button" class="btn btn-secondary" @click="historyDialog?.open()">
						<AppIcon name="history" :size="16" /><span class="sr-only sm:not-sr-only">History</span><span v-if="history.entries.value.length" class="chip !px-2 !py-0 bg-surface-container-lowest text-on-surface-variant">{{ history.entries.value.length }}</span>
					</button>
				</div>
			</div>
			<div class="h-px bg-surface-container-high/70" />
		</header>

		<main id="main" tabindex="-1" class="mx-auto max-w-[1600px] space-y-6 px-4 py-6 outline-none sm:px-6">
			<section class="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
				<div>
					<h1 class="mb-2 text-3xl font-semibold tracking-tight sm:text-4xl">Turn JSON into clean HTML or Markdown</h1>
					<p class="max-w-xl text-sm text-on-surface-variant">Paste a document, open a file or load a public API. Objects become lists, flat records become tables, links and images are picked up, and everything is escaped. It all runs in your browser.</p>
				</div>
				<FetchBar @loaded="onFetched" />
			</section>

			<div class="grid grid-cols-1 gap-6 xl:h-[calc(100vh-18rem)] xl:min-h-[34rem] xl:grid-cols-2">
				<JsonEditor ref="editor" :model-value="text" :status="status" class="h-[30rem] xl:h-auto" @update:model-value="onInput" @format="doFormat" @minify="doMinify" @sort="doSort" @clear="clearEditor" @file="loadFile" />
				<OutputPane v-model:format="format" v-model:view="view" v-model:options="options" :state="outputState" :html="preview.html" :source="preview.source" :error="errorInfo" :cut-at="cutAt" class="h-[34rem] xl:h-auto" @copy="copy" @download="download" @sample="loadSample" @jump="(o) => editor?.jumpTo(o)" />
			</div>
		</main>

		<footer class="mt-6 bg-surface-container-low/60">
			<div class="mx-auto flex max-w-[1600px] flex-col gap-1 px-4 py-4 text-xs text-on-surface-variant sm:flex-row sm:items-center sm:justify-between sm:px-6">
				<p class="flex items-center gap-2"><AppIcon name="check-circle" :size="14" class="text-success" />Runs in your browser. Pasted JSON and files are never uploaded.</p>
				<p>Recent documents are saved on this device only. Use History to remove them.</p>
			</div>
		</footer>

		<HistoryDialog ref="historyDialog" :entries="history.entries.value" @restore="restore" @remove="history.remove" @replace="history.replace" />

		<div class="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4" :role="toast?.tone === 'error' ? 'alert' : 'status'" aria-live="polite">
			<Transition enter-active-class="transition duration-200 ease-out" enter-from-class="translate-y-3 opacity-0" leave-active-class="transition duration-150 ease-in" leave-to-class="translate-y-3 opacity-0">
				<div v-if="toast" :key="toast.id" class="pointer-events-auto flex max-w-md items-center gap-3 rounded-lg px-4 py-2.5 text-sm shadow-ambient" :class="toast.tone === 'error' ? 'bg-error-container text-on-error-container' : 'bg-inverse-surface text-inverse-on-surface'">
					<AppIcon :name="toast.tone === 'error' ? 'alert' : 'check-circle'" :size="16" class="shrink-0" />
					<span>{{ toast.message }}</span>
					<button v-if="toast.action" type="button" class="min-h-8 rounded-md px-2 font-semibold underline underline-offset-2" :class="toast.tone === 'error' ? '' : 'text-inverse-primary'" @click="toast.action.run(); dismiss()">{{ toast.action.label }}</button>
					<button type="button" class="flex h-8 w-8 items-center justify-center rounded-md opacity-80 hover:opacity-100" aria-label="Dismiss" @click="dismiss"><AppIcon name="x" :size="14" /></button>
				</div>
			</Transition>
		</div>
	</div>
</template>
