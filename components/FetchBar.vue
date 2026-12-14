<script setup lang="ts">
import { fetchJsonText } from '~/lib/fetchJson'

const emit = defineEmits<{ (e: 'loaded', payload: { text: string; label: string }): void }>()

const EXAMPLE = 'https://jsonplaceholder.typicode.com/users'
const uid = useId()
const url = ref('')
const loading = ref(false)
const error = ref('')
let controller: AbortController | null = null

async function submit() {
	if (loading.value) return
	error.value = ''
	loading.value = true
	controller = new AbortController()
	const result = await fetchJsonText(url.value, { signal: controller.signal })
	controller = null
	loading.value = false
	if (result.ok) emit('loaded', { text: result.text, label: result.label })
	else if (!result.cancelled) error.value = result.message
}

const cancel = () => controller?.abort()
onBeforeUnmount(cancel)
</script>

<template>
	<form class="w-full md:max-w-xl" novalidate @submit.prevent="submit">
		<label :for="`${uid}-url`" class="mb-1.5 block text-xs font-semibold text-on-surface-variant">Load JSON from a URL</label>
		<div class="flex gap-2 rounded-lg bg-surface-container-low p-1.5">
			<div class="relative flex min-w-0 flex-1 items-center">
				<AppIcon name="link" :size="16" class="pointer-events-none absolute left-3 text-on-surface-variant" />
				<input :id="`${uid}-url`" v-model="url" type="url" inputmode="url" autocomplete="off" spellcheck="false" :placeholder="EXAMPLE" :aria-invalid="!!error" :aria-describedby="error ? `${uid}-err` : undefined" class="field !bg-transparent !pl-9" @input="error = ''" />
			</div>
			<button v-if="!loading" type="submit" class="btn btn-primary shrink-0">Fetch</button>
			<button v-else type="button" class="btn btn-secondary shrink-0" @click="cancel"><AppIcon name="spinner" :size="16" />Cancel</button>
		</div>
		<p v-if="error" :id="`${uid}-err`" class="mt-2 flex items-start gap-2 rounded-lg bg-error-container px-3 py-2 text-xs font-medium text-on-error-container" role="alert">
			<AppIcon name="alert" :size="16" class="mt-px shrink-0" />{{ error }}
		</p>
		<p v-else class="mt-2 text-xs text-on-surface-variant">
			Public APIs only: no keys or cookies are sent. <button type="button" class="font-semibold text-primary underline underline-offset-2" @click="url = EXAMPLE">Use an example address</button>
		</p>
	</form>
</template>
