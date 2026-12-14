<script setup lang="ts">
import { SAMPLES } from '~/lib/samples'

export interface OutputOptions { humanizeKeys: boolean; images: boolean; tables: boolean }

defineProps<{
	state: 'loading' | 'empty' | 'invalid' | 'ok'
	/** Sanitised HTML to show in the rendered view. */
	html: string
	/** Text to show in the source view. */
	source: string
	error: { message: string; line: number | null; column: number | null; offset: number | null } | null
	/** Items shown per long list, or 0 when nothing was cut. */
	cutAt: number
}>()
const format = defineModel<'html' | 'markdown'>('format', { required: true })
const view = defineModel<'rendered' | 'source'>('view', { required: true })
const options = defineModel<OutputOptions>('options', { required: true })
defineEmits<{ (e: 'copy'): void; (e: 'download'): void; (e: 'sample', id: string): void; (e: 'jump', offset: number): void }>()

const setOption = (key: keyof OutputOptions, value: boolean) => (options.value = { ...options.value, [key]: value })
const OPTION_LABELS: [keyof OutputOptions, string][] = [
	['humanizeKeys', 'Readable key names'],
	['images', 'Show images'],
	['tables', 'Tables for records'],
]
</script>

<template>
	<section class="flex min-h-0 flex-col overflow-hidden rounded-xl bg-surface-container-lowest shadow-ambient" aria-labelledby="output-h">
		<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 bg-surface-container-low px-4 py-3">
			<h2 id="output-h" class="flex items-center gap-2 text-sm font-semibold text-on-surface"><AppIcon name="eye" :size="18" class="text-primary" />Output</h2>
			<div class="flex flex-wrap items-center gap-2">
				<fieldset class="flex rounded-full bg-surface-container-high p-1">
					<legend class="sr-only">Output format</legend>
					<label v-for="f in [['html', 'HTML'], ['markdown', 'Markdown']] as const" :key="f[0]" class="relative cursor-pointer">
						<input v-model="format" type="radio" name="format" :value="f[0]" class="peer sr-only" />
						<span class="block rounded-full px-3.5 py-1.5 text-xs font-semibold text-on-surface-variant transition peer-checked:bg-surface-container-lowest peer-checked:text-primary peer-checked:shadow-sm peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-primary">{{ f[1] }}</span>
					</label>
				</fieldset>
				<fieldset class="flex rounded-full bg-surface-container-high p-1">
					<legend class="sr-only">View</legend>
					<label v-for="v in [['rendered', 'Preview'], ['source', 'Source']] as const" :key="v[0]" class="relative cursor-pointer">
						<input v-model="view" type="radio" name="view" :value="v[0]" class="peer sr-only" />
						<span class="block rounded-full px-3.5 py-1.5 text-xs font-semibold text-on-surface-variant transition peer-checked:bg-surface-container-lowest peer-checked:text-primary peer-checked:shadow-sm peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-primary">{{ v[1] }}</span>
					</label>
				</fieldset>
				<button type="button" class="btn btn-secondary !min-h-9 !px-3" :disabled="state !== 'ok'" @click="$emit('copy')"><AppIcon name="copy" :size="15" />Copy</button>
				<button type="button" class="btn btn-primary !min-h-9 !px-3" :disabled="state !== 'ok'" @click="$emit('download')"><AppIcon name="download" :size="15" />Download<span class="sr-only"> {{ format === 'html' ? '.html' : '.md' }} file</span></button>
			</div>
		</div>

		<fieldset class="flex flex-wrap gap-x-5 gap-y-1 bg-surface-container-low/60 px-4 pb-3 pt-1">
			<legend class="sr-only">Conversion options</legend>
			<label v-for="[key, text] in OPTION_LABELS" :key="key" class="flex min-h-8 cursor-pointer items-center gap-2 text-xs font-medium text-on-surface-variant">
				<input type="checkbox" :checked="options[key]" class="h-4 w-4 rounded accent-primary" @change="setOption(key, ($event.target as HTMLInputElement).checked)" />{{ text }}
			</label>
		</fieldset>

		<p v-if="state === 'ok' && cutAt" class="flex items-center gap-2 bg-primary-fixed px-4 py-2 text-xs font-medium text-on-primary-fixed" role="note">
			<AppIcon name="info" :size="15" class="shrink-0" />Long lists show their first {{ cutAt }} items here. Copy and Download include everything.
		</p>

		<div class="min-h-0 flex-1 overflow-auto">
			<div v-if="state === 'loading'" class="space-y-3 p-8" aria-busy="true" aria-label="Loading">
				<div class="h-4 w-1/3 animate-pulse rounded bg-surface-container-high" />
				<div class="h-4 w-2/3 animate-pulse rounded bg-surface-container" />
				<div class="h-4 w-1/2 animate-pulse rounded bg-surface-container" />
			</div>

			<div v-else-if="state === 'empty'" class="flex h-full min-h-64 flex-col items-center justify-center gap-4 p-8 text-center">
				<span class="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-fixed text-primary"><AppIcon name="sparkles" :size="22" /></span>
				<div>
					<p class="text-base font-semibold text-on-surface">Nothing to convert yet</p>
					<p class="mt-1 max-w-sm text-sm text-on-surface-variant">Paste JSON, open a file, load a URL, or start from a sample.</p>
				</div>
				<ul class="m-0 flex list-none flex-wrap justify-center gap-2 p-0">
					<li v-for="s in SAMPLES" :key="s.id"><button type="button" class="btn btn-secondary !min-h-9 !px-3" :title="s.blurb" @click="$emit('sample', s.id)">{{ s.name }}</button></li>
				</ul>
			</div>

			<div v-else-if="state === 'invalid' && error" class="flex h-full min-h-64 flex-col items-center justify-center gap-3 p-8 text-center">
				<span class="flex h-12 w-12 items-center justify-center rounded-xl bg-error-container text-on-error-container"><AppIcon name="alert" :size="22" /></span>
				<p class="text-base font-semibold text-on-surface">Fix the JSON to see the output</p>
				<p class="max-w-sm text-sm text-on-surface-variant">{{ error.message }}<template v-if="error.line"> at line {{ error.line }}, column {{ error.column }}</template>.</p>
				<button v-if="error.offset !== null" type="button" class="btn btn-secondary" @click="$emit('jump', error.offset)">Go to error</button>
			</div>

			<div v-else-if="view === 'rendered'" class="p-6 sm:p-8" tabindex="0" role="region" aria-label="Rendered preview">
				<div class="doc" v-html="html" />
			</div>
			<pre v-else class="scroll-quiet m-0 overflow-auto p-6 font-mono text-[13px] leading-6 text-on-surface" tabindex="0" aria-label="Source code"><code>{{ source }}</code></pre>
		</div>
	</section>
</template>
