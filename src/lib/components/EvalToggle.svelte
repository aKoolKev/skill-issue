<script lang="ts">
	// The switch for the eval bar (EvalBar.svelte), with Stockfish's score next to it. Remembered
	// on this device for every board that offers it.
	import { Switch } from '@skeletonlabs/skeleton-svelte';
	import Spinner from '$lib/components/Spinner.svelte';
	import type { Score } from '$lib/engine';
	import { evalLabel } from '$lib/evalBar';

	let {
		on = $bindable(false),
		white = null,
		thinking = false,
		onchange
	}: {
		on?: boolean;
		white?: Score | null;
		thinking?: boolean;
		onchange?: (on: boolean) => void;
	} = $props();
</script>

<Switch
	class="flex items-center justify-between gap-4"
	checked={on}
	onCheckedChange={(d) => {
		on = d.checked;
		onchange?.(d.checked);
	}}
>
	<Switch.Label class="flex flex-col">
		<span class="flex items-center gap-2 text-sm font-medium">
			Show evaluation
			{#if on}
				{#if thinking}
					<Spinner label="Stockfish is thinking" class="size-3.5 text-muted" />
				{:else if white}
					<span class="font-mono text-xs text-muted tabular-nums">{evalLabel(white)}</span>
				{/if}
			{/if}
		</span>
		<span class="text-xs text-muted">Stockfish's bar beside the board</span>
	</Switch.Label>
	<Switch.Control class="shrink-0">
		<Switch.Thumb />
	</Switch.Control>
	<Switch.HiddenInput />
</Switch>
