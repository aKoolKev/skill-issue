<script lang="ts">
	import { onDestroy } from 'svelte';
	import { ChevronLeft, ChevronRight, Play } from '@lucide/svelte';

	// A line of moves to step through on a board the parent draws: numbered chips (the side the
	// line is for in accent, the other side tinted), Previous / Next / Play. step -1 is the start
	// position. Used by the Tools puzzle drills.
	let {
		start,
		moves,
		step = $bindable(-1),
		label = 'The line',
		danger = 'other'
	}: {
		/** The FEN the line starts from, for move numbers */
		start: string;
		moves: { san: string; solver: boolean }[];
		step?: number;
		label?: string;
		/** Whose moves are tinted red: the solver's (when they're your opponent) or the other side's */
		danger?: 'solver' | 'other';
	} = $props();

	let playing: ReturnType<typeof setInterval> | undefined;
	onDestroy(() => clearInterval(playing));

	const numbers = $derived.by(() => {
		const [, turn, , , , full] = start.split(' ');
		let number = Number(full) || 1;
		let white = turn === 'w';
		return moves.map((_, i) => {
			const text = white ? `${number}.` : i === 0 ? `${number}...` : '';
			if (!white) number += 1;
			white = !white;
			return text;
		});
	});

	function goTo(next: number) {
		clearInterval(playing);
		step = Math.max(-1, Math.min(moves.length - 1, next));
	}
	function playLine() {
		goTo(-1);
		playing = setInterval(() => {
			if (step >= moves.length - 1) clearInterval(playing);
			else step += 1;
		}, 900);
	}
</script>

<div class="flex flex-col gap-2">
	<div class="flex items-center justify-between gap-2">
		<span class="text-sm font-semibold">{label}</span>
		<div class="flex gap-1">
			<button
				type="button"
				class="btn-icon preset-tonal"
				aria-label="Previous move"
				disabled={step < 0}
				onclick={() => goTo(step - 1)}><ChevronLeft class="size-4" /></button
			>
			<button
				type="button"
				class="btn-icon preset-tonal"
				aria-label="Next move"
				disabled={step >= moves.length - 1}
				onclick={() => goTo(step + 1)}><ChevronRight class="size-4" /></button
			>
			<button
				type="button"
				class="btn-icon preset-tonal"
				aria-label="Play the line"
				onclick={playLine}><Play class="size-4" /></button
			>
		</div>
	</div>
	<ol class="flex flex-wrap gap-1 font-mono text-sm" aria-label={label}>
		{#each moves as move, i (i)}
			<li>
				<button
					type="button"
					class="chip {step === i
						? 'preset-accent'
						: move.solver === (danger === 'solver')
							? 'bg-error-500/15'
							: 'preset-tonal'}"
					aria-current={step === i ? 'step' : undefined}
					onclick={() => goTo(i)}
					>{#if numbers[i]}<span class="opacity-60">{numbers[i]}</span>{/if}{move.san}<span
						class="sr-only">{move.solver === (danger === 'solver') ? ' (theirs)' : ' (yours)'}</span
					></button
				>
			</li>
		{/each}
	</ol>
</div>
