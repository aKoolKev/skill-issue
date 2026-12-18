<script lang="ts">
	// The pin toggle for a card or row, and when pinned, buttons to move it earlier or later among
	// the pins ($lib/pins.svelte.ts). Sits above a card's stretched link (relative z-10).
	import { ChevronLeft, ChevronRight, Pin } from '@lucide/svelte';
	import { pins } from '$lib/pins.svelte';
	import type { PinScope } from '$lib/pins';

	let {
		scope,
		id,
		name,
		class: className = ''
	}: { scope: PinScope; id: string; name: string; class?: string } = $props();

	const list = $derived(pins.list(scope));
	const at = $derived(list.indexOf(id));
	const pinned = $derived(at >= 0);
</script>

<div class="relative z-10 flex items-center gap-0.5 {className}">
	{#if pinned && list.length > 1}
		<button
			type="button"
			class="btn-icon btn-icon-sm hover:preset-tonal"
			aria-label="Move {name} earlier"
			title="Move earlier"
			disabled={at === 0}
			onclick={() => pins.move(scope, id, -1)}><ChevronLeft class="size-4" /></button
		>
		<button
			type="button"
			class="btn-icon btn-icon-sm hover:preset-tonal"
			aria-label="Move {name} later"
			title="Move later"
			disabled={at === list.length - 1}
			onclick={() => pins.move(scope, id, 1)}><ChevronRight class="size-4" /></button
		>
	{/if}
	<button
		type="button"
		class="btn-icon btn-icon-sm {pinned ? 'preset-accent-soft' : 'hover:preset-tonal'}"
		aria-pressed={pinned}
		aria-label="Pin {name}"
		title={pinned ? 'Pinned: tap to unpin' : 'Pin to the top'}
		onclick={() => pins.toggle(scope, id)}
	>
		<Pin class="size-4 {pinned ? 'fill-current' : ''}" />
	</button>
</div>
