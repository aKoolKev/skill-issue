<script lang="ts">
	import { AlarmClock, Hourglass, Timer, Zap } from '@lucide/svelte';
	import type { Card } from '$lib/analysis';
	import type { Game } from '$lib/games';
	import { clockAdvice, clockStats, FAST_SECONDS, per100, type Situation } from '$lib/clock';

	// Your clock and your blunders ($lib/clock.ts): blunders per 100 moves with time to think,
	// low on time and moving fast, and what to change when one stands out. Blunders page.
	let { games, cards, checked }: { games: Game[]; cards: Card[]; checked: Set<string> } = $props();

	const stats = $derived(clockStats(games, checked, cards));
	const advice = $derived(clockAdvice(stats));
	const flagged = $derived(new Set(advice.map((a) => a.situation)));

	const TILES: { situation: Situation; label: string; hint: string; icon: typeof Timer }[] = [
		{ situation: 'calm', label: 'Time to think', hint: 'Most of your moves', icon: Hourglass },
		{ situation: 'low', label: 'Low on time', hint: 'Under 10% of your clock', icon: AlarmClock },
		{
			situation: 'fast',
			label: 'Moving fast',
			hint: `Under ${FAST_SECONDS} s, with time left`,
			icon: Zap
		}
	];
</script>

{#if stats.games >= 3}
	<section
		class="flex flex-col gap-4 card preset-filled-surface-100-900 p-4"
		aria-labelledby="clock-heading"
	>
		<div class="flex flex-col gap-1">
			<h2 id="clock-heading" class="flex items-center gap-2 h5">
				<Timer class="size-5 text-accent-icon" aria-hidden="true" /> Your clock
			</h2>
			<p class="text-sm text-muted">
				Blunders per 100 moves, over {stats.games} checked games with clock times.
			</p>
		</div>

		<ul class="grid gap-2 sm:grid-cols-3">
			{#each TILES as tile (tile.situation)}
				{@const rate = per100(stats, tile.situation)}
				<li
					class="flex flex-col gap-0.5 rounded-base border p-3 {flagged.has(tile.situation)
						? 'border-error-500/50 bg-error-500/10'
						: 'border-surface-200-800'}"
				>
					<span class="flex items-center gap-1.5 text-sm font-medium">
						<tile.icon class="size-4 text-muted" aria-hidden="true" />
						{tile.label}
					</span>
					<span class="text-2xl font-bold tabular-nums">
						{rate === null ? '–' : rate.toFixed(1)}
					</span>
					<span class="text-xs text-muted">
						{rate === null
							? `Not enough moves yet (${stats.moves[tile.situation]})`
							: `${stats.blunders[tile.situation]} in ${stats.moves[tile.situation]} moves`}
						· {tile.hint}
					</span>
				</li>
			{/each}
		</ul>

		{#if advice.length}
			<ul class="flex flex-col gap-3">
				{#each advice as a (a.situation)}
					<li class="flex flex-col gap-1">
						<p class="font-semibold">{a.headline}</p>
						<p class="text-sm text-muted">{a.tip}</p>
					</li>
				{/each}
			</ul>
		{:else if per100(stats, 'calm') !== null && per100(stats, 'low') !== null && per100(stats, 'fast') !== null}
			<p class="text-sm">
				Your clock isn’t the problem: you blunder about as often in a hurry as with time to think.
				The patterns above are where the points go.
			</p>
		{:else}
			<p class="text-sm text-muted">
				Not enough moves in a hurry yet to compare. Check more games to see whether the clock costs
				you.
			</p>
		{/if}
	</section>
{/if}
