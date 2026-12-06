<script lang="ts">
	import { ArrowUp } from '@lucide/svelte';

	// A round arrow in the corner once the page has scrolled a screen or so down; takes you back up.
	// Sits above the phone's bottom bar. Smooth, unless reduced motion is asked for.
	let y = $state(0);
	let height = $state(0);
	const shown = $derived(y > Math.max(600, height));

	function top() {
		const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
		window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
	}
</script>

<svelte:window bind:scrollY={y} bind:innerHeight={height} />

{#if shown}
	<button
		type="button"
		class="fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 btn-icon size-11 rounded-full preset-filled-surface-50-950 shadow-lg ring-1 ring-surface-200-800 transition-transform hover:-translate-y-0.5 md:right-6 md:bottom-6"
		aria-label="Back to top"
		title="Back to top"
		onclick={top}
	>
		<ArrowUp class="size-5" />
	</button>
{/if}
