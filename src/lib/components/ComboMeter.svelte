<script lang="ts">
	import { Zap } from '@lucide/svelte';
	import { multiplier, type Run } from '$lib/xp';

	// The session's run while it's going: XP earned so far, the combo multiplier, and the last
	// answer's points popping in beside it ($lib/xp.ts).
	let { run }: { run: Run } = $props();

	const times = $derived(multiplier(run.combo));
</script>

<div class="flex flex-wrap items-center gap-2 text-sm" aria-live="polite">
	<span class="badge preset-tonal font-semibold">{run.xp} XP</span>
	<span
		class="badge flex items-center gap-1 font-semibold transition-colors {times > 1
			? 'preset-accent'
			: 'preset-tonal'}"
	>
		<Zap class="size-3.5" aria-hidden="true" />
		x{times}
		{#if run.combo}<span class="font-normal">· {run.combo} in a row</span>{/if}
	</span>
	{#key run.xp}
		{#if run.last}
			<span class="gain font-semibold text-tint-success">+{run.last}</span>
		{/if}
	{/key}
</div>

<style>
	/* The points just earned float up and fade */
	@media (prefers-reduced-motion: no-preference) {
		.gain {
			animation: gain 1.2s ease-out both;
		}
	}
	@keyframes gain {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
		20% {
			opacity: 1;
			transform: translateY(0);
		}
		to {
			opacity: 0;
			transform: translateY(-8px);
		}
	}
</style>
