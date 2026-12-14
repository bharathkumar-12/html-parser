<script setup lang="ts">
import type { EditorStatus } from '~/lib/json'

const props = defineProps<{ modelValue: string; status: EditorStatus }>()
const emit = defineEmits<{
	(e: 'update:modelValue', value: string): void
	(e: 'format'): void
	(e: 'minify'): void
	(e: 'sort'): void
	(e: 'clear'): void
	(e: 'file', file: File): void
}>()

const area = ref<HTMLTextAreaElement | null>(null)
const picker = ref<HTMLInputElement | null>(null)
const dragging = ref(false)
const valid = computed(() => props.status.kind === 'valid')

/** Select the character at `offset` and scroll it into view. */
function jumpTo(offset: number) {
	const el = area.value
	if (!el) return
	const safe = Math.max(0, Math.min(offset, el.value.length))
	el.focus()
	el.setSelectionRange(safe, Math.min(safe + 1, el.value.length))
	const line = el.value.slice(0, safe).split('\n').length - 1
	const lineHeight = parseFloat(getComputedStyle(el).lineHeight) || 24
	el.scrollTop = Math.max(0, line * lineHeight - el.clientHeight / 2)
}
defineExpose({ jumpTo, focus: () => area.value?.focus() })

function onPick(event: Event) {
	const input = event.target as HTMLInputElement
	const file = input.files?.[0]
	if (file) emit('file', file)
	input.value = '' // allow choosing the same file again
}

function onDrop(event: DragEvent) {
	dragging.value = false
	const file = event.dataTransfer?.files?.[0]
	if (file) emit('file', file)
}
</script>

<template>
	<section class="on-dark relative flex min-h-0 flex-col overflow-hidden rounded-xl bg-inverse-surface shadow-ambient" aria-labelledby="editor-h" @dragover.prevent="dragging = true" @dragleave.self="dragging = false" @drop.prevent="onDrop">
		<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-white/5 px-4 py-3">
			<h2 id="editor-h" class="flex items-center gap-2 text-sm font-semibold text-white"><AppIcon name="braces" :size="18" class="text-inverse-primary" />JSON input</h2>
			<div class="flex flex-wrap items-center gap-1.5" role="toolbar" aria-label="Input tools">
				<button type="button" class="btn btn-dark !min-h-9 !px-3" :disabled="!valid" title="Re-indent with two spaces" @click="emit('format')"><AppIcon name="wand" :size="15" />Format</button>
				<button type="button" class="btn btn-dark !min-h-9 !px-3" :disabled="!valid" title="Remove all whitespace" @click="emit('minify')"><AppIcon name="minify" :size="15" />Minify</button>
				<button type="button" class="btn btn-dark !min-h-9 !px-3" :disabled="!valid" title="Sort keys alphabetically at every level" @click="emit('sort')"><AppIcon name="sort" :size="15" />Sort keys</button>
				<button type="button" class="btn btn-dark !min-h-9 !px-3" @click="picker?.click()"><AppIcon name="upload" :size="15" />Open file</button>
				<button type="button" class="btn btn-dark !min-h-9 !px-3" :disabled="!modelValue" @click="emit('clear')"><AppIcon name="trash" :size="15" />Clear</button>
				<input ref="picker" type="file" accept=".json,.txt,application/json,text/plain" class="sr-only" tabindex="-1" aria-label="Choose a JSON file" @change="onPick" />
			</div>
		</div>

		<label for="json-input" class="sr-only">JSON input</label>
		<textarea
			id="json-input"
			ref="area"
			:value="modelValue"
			class="scroll-quiet min-h-0 flex-1 resize-none bg-transparent p-4 font-mono text-[13px] leading-6 text-white/90 placeholder:text-white/55 focus-visible:outline-offset-[-3px]"
			placeholder="Paste JSON here, drop a .json file, or pick a sample from the menu."
			spellcheck="false"
			autocomplete="off"
			autocapitalize="off"
			wrap="off"
			:aria-invalid="status.kind === 'invalid'"
			aria-describedby="editor-status"
			@input="emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)"
		/>

		<div id="editor-status" class="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 bg-white/5 px-4 py-2.5 text-xs" role="status" aria-live="polite">
			<template v-if="status.kind === 'valid'">
				<span class="chip bg-success-container text-success"><AppIcon name="check-circle" :size="14" />Valid JSON</span>
				<span class="text-white/75">{{ status.summary }}</span>
			</template>
			<template v-else-if="status.kind === 'invalid'">
				<span class="chip bg-error-container text-on-error-container"><AppIcon name="alert" :size="14" />Invalid JSON</span>
				<span class="min-w-0 text-error-on-dark">{{ status.message }}<template v-if="status.line"> at line {{ status.line }}, column {{ status.column }}</template></span>
				<button v-if="status.offset !== null" type="button" class="font-semibold text-inverse-primary underline underline-offset-2" @click="jumpTo(status.offset)">Go to error</button>
			</template>
			<span v-else class="text-white/75">Waiting for JSON.</span>
		</div>

		<div v-if="dragging" class="pointer-events-none absolute inset-0 flex items-center justify-center bg-inverse-surface/90 text-sm font-semibold text-white ring-2 ring-inset ring-inverse-primary" aria-hidden="true">
			<AppIcon name="upload" :size="20" class="mr-2" />Drop a .json file to open it
		</div>
	</section>
</template>
