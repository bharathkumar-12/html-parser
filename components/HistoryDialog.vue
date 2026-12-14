<script setup lang="ts">
import { formatBytes } from '~/lib/json'
import { timeAgo, type HistoryEntry } from '~/lib/history'

const props = defineProps<{ entries: HistoryEntry[] }>()
const emit = defineEmits<{ (e: 'restore', id: string): void; (e: 'remove', id: string): void; (e: 'replace', list: HistoryEntry[]): void }>()

const dialog = ref<HTMLDialogElement | null>(null)
const now = ref(Date.now())
// A modal dialog makes the rest of the page inert, so the Undo for "Clear all" has to live inside it.
const cleared = ref<HistoryEntry[] | null>(null)

function open() {
	now.value = Date.now()
	cleared.value = null
	dialog.value?.showModal()
}
const close = () => dialog.value?.close()

function clearAll() {
	cleared.value = props.entries
	emit('replace', [])
}
function undoClear() {
	if (cleared.value) emit('replace', cleared.value)
	cleared.value = null
}
defineExpose({ open, close })

const onBackdrop = (e: MouseEvent) => {
	if (e.target === dialog.value) close()
}
</script>

<template>
	<dialog ref="dialog" aria-labelledby="history-h" class="m-auto w-[min(34rem,calc(100vw-2rem))] max-h-[min(36rem,calc(100dvh-2rem))] overflow-hidden rounded-xl bg-surface-container-lowest p-0 text-on-surface shadow-ambient backdrop:bg-inverse-surface/40" @click="onBackdrop">
		<div class="flex max-h-[inherit] flex-col">
			<div class="flex items-center justify-between gap-4 bg-surface-container-low px-5 py-4">
				<div>
					<h2 id="history-h" class="text-base font-semibold">Recent documents</h2>
					<p class="mt-0.5 text-xs text-on-surface-variant">Saved only in this browser. Large documents are not kept.</p>
				</div>
				<button type="button" class="flex h-10 w-10 items-center justify-center rounded-full text-on-surface-variant transition hover:bg-surface-container-high" aria-label="Close" @click="close"><AppIcon name="x" :size="18" /></button>
			</div>

			<div v-if="!entries.length" class="px-5 py-10 text-center text-sm text-on-surface-variant" role="status">
				<template v-if="cleared">History cleared. <button type="button" class="font-semibold text-primary underline underline-offset-2" @click="undoClear">Undo</button></template>
				<template v-else>Nothing here yet. Documents you edit, open or fetch appear here.</template>
			</div>
			<ul v-else class="scroll-quiet m-0 min-h-0 flex-1 list-none divide-y divide-surface-container overflow-y-auto p-0">
				<li v-for="e in entries" :key="e.id" class="flex items-center gap-3 px-5 py-3">
					<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-fixed text-primary"><AppIcon name="file" :size="17" /></span>
					<div class="min-w-0 flex-1">
						<p class="truncate text-sm font-semibold">{{ e.label }}</p>
						<p class="text-xs text-on-surface-variant">{{ timeAgo(e.at, now) }} · {{ formatBytes(e.text.length) }}</p>
					</div>
					<button type="button" class="btn btn-secondary !min-h-9 !px-3" @click="emit('restore', e.id); close()">Restore<span class="sr-only"> {{ e.label }}</span></button>
					<button type="button" class="flex h-9 w-9 items-center justify-center rounded-full text-on-surface-variant transition hover:bg-error-container hover:text-on-error-container" @click="emit('remove', e.id)"><AppIcon name="trash" :size="16" /><span class="sr-only">Delete {{ e.label }}</span></button>
				</li>
			</ul>

			<div v-if="entries.length" class="flex justify-end bg-surface-container-low px-5 py-3">
				<button type="button" class="btn btn-ghost !min-h-9" @click="clearAll">Clear all</button>
			</div>
		</div>
	</dialog>
</template>
