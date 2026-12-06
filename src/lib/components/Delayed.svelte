<script lang="ts">
	import type { Snippet } from 'svelte';

	// Shows its content only after `delay` ms, so a loading indicator for a quick
	// request never flashes on screen. Unmounting it (the request finished) cancels it.
	let { delay = 150, children }: { delay?: number; children: Snippet } = $props();

	let show = $state(false);

	$effect(() => {
		if (delay <= 0) {
			show = true;
			return;
		}
		const timer = setTimeout(() => (show = true), delay);
		return () => clearTimeout(timer);
	});
</script>

{#if show}
	{@render children()}
{/if}
