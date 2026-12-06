<script lang="ts">
	import { LoaderCircle } from '@lucide/svelte';
	import Delayed from './Delayed.svelte';

	// A small spinning ring for "this is saving". Render it only while the request
	// is pending; it waits `delay` ms before appearing so fast requests don't flash.
	// Takes the surrounding text color (currentColor), so it reads in every theme.
	let {
		label = 'Loading',
		delay = 150,
		class: className = 'size-4'
	}: { label?: string; delay?: number; class?: string } = $props();
</script>

<Delayed {delay}>
	<span role="status" class="inline-flex shrink-0 items-center">
		<!-- Reduced motion: the ring stays still instead of spinning -->
		<LoaderCircle class="animate-spin motion-reduce:animate-none {className}" aria-hidden="true" />
		{#if label}<span class="sr-only">{label}</span>{/if}
	</span>
</Delayed>
