<script setup lang="ts">
const props = withDefaults(defineProps<{ name: string; size?: number | string }>(), { size: 18 })

// 24x24 stroke icons; "|" separates sub-paths. They are decorative (aria-hidden): the text or
// aria-label of the control they sit in carries the name.
const ICONS: Record<string, string> = {
	braces: 'M9 4C7 4 6 5 6 7v2c0 1.3-.7 2.5-2 3 1.3.5 2 1.7 2 3v2c0 2 1 3 3 3|M15 4c2 0 3 1 3 3v2c0 1.3.7 2.5 2 3-1.3.5-2 1.7-2 3v2c0 2-1 3-3 3',
	upload: 'M12 16V4|M7 9l5-5 5 5|M5 20h14',
	download: 'M12 4v12|M7 11l5 5 5-5|M5 20h14',
	copy: 'M9 9h10v11H9z|M5 15V4h10',
	link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1|M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
	history: 'M4 12a8 8 0 1 0 2.4-5.7L4 8.5|M4 4v4.5h4.5|M12 8v4l3 2',
	trash: 'M5 7h14|M10 7V4h4v3|M7 7l1 13h8l1-13|M10 11v5|M14 11v5',
	check: 'M5 12.5l4.5 4.5L19 7.5',
	'check-circle': 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z|M8.2 12.3l2.7 2.7 5-5.3',
	alert: 'M12 3.5l9.5 16.5h-19z|M12 10v4.5|M12 17.4v.1',
	x: 'M6 6l12 12|M18 6L6 18',
	wand: 'M4 20L15 9|M14 4l.7 1.8L16.5 6.5l-1.8.7L14 9l-.7-1.8-1.8-.8 1.8-.7z|M19 11l.5 1.3 1.3.5-1.3.5L19 14.6l-.5-1.3-1.3-.5 1.3-.5z',
	minify: 'M4 9h16|M4 15h16|M9 4l3 3 3-3|M9 20l3-3 3 3',
	sort: 'M8 5v14|M4 15l4 4 4-4|M16 19V5|M12 9l4-4 4 4',
	eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z|M12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z',
	code: 'M9 7l-5 5 5 5|M15 7l5 5-5 5',
	file: 'M6 3h8l4 4v14H6z|M14 3v4h4|M9 13h6|M9 17h6',
	info: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z|M12 11v5|M12 7.8v.2',
	spinner: 'M12 3.5a8.5 8.5 0 1 0 8.5 8.5',
	chevron: 'M6 9l6 6 6-6',
	sparkles: 'M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z|M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z',
}
const paths = computed(() => (ICONS[props.name] ?? '').split('|'))
</script>

<template>
	<svg :width="size" :height="size" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" :class="name === 'spinner' ? 'animate-spin' : ''">
		<path v-for="d in paths" :key="d" :d="d" />
	</svg>
</template>
