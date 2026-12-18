<script lang="ts">
	// The Stats tab: what the player's recent games say ($lib/playerStats.ts), in the time control
	// picked above. Takeaways in plain words first, then the numbers behind them.
	import { BarChart, LineChart } from 'layerchart';
	import { Lightbulb, LoaderCircle } from '@lucide/svelte';
	import { player } from '$lib/player.svelte';
	import RecordBar from '$lib/components/RecordBar.svelte';
	import {
		DAY_PARTS,
		ENDING_LABELS,
		STRENGTHS,
		afterLoss,
		bestWin,
		byColor,
		byDayPart,
		byStrength,
		endings,
		insights,
		lengths,
		mostPlayed,
		ratingSeries,
		ratingSummary,
		record,
		streaks
	} from '$lib/playerStats';

	const games = $derived(player.games);
	const all = $derived(record(games));
	const ratingClass = $derived(
		player.timeControl === 'all' ? mostPlayed(games) : player.timeControl
	);
	const series = $derived(ratingClass ? ratingSeries(games, ratingClass) : []);
	const rating = $derived(ratingSummary(series));
	const colors = $derived(byColor(games));
	const strength = $derived(byStrength(games));
	const ends = $derived(endings(games));
	const parts = $derived(byDayPart(games).filter((p) => p.games > 0));
	const runs = $derived(streaks(games));
	const tilt = $derived(afterLoss(games));
	const best = $derived(bestWin(games));
	const length = $derived(lengths(games));
	const takeaways = $derived(insights(games));

	const pct = (n: number | null) => (n === null ? '–' : `${Math.round(n * 100)}%`);
	const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : '±'}${Math.abs(n)}`;
	const WORDS = {
		win: ['win', 'wins'],
		loss: ['loss', 'losses'],
		draw: ['draw', 'draws']
	} as const;
	const inARow = (result: 'win' | 'loss' | 'draw', run: number) =>
		`${run} ${WORDS[result][run === 1 ? 0 : 1]} in a row`;
	const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
	const date = (d: Date) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
	const partRows = $derived(
		parts.map((p) => ({ label: p.label, score: Math.round((p.score ?? 0) * 100), games: p.games }))
	);
	let lockedRating = $state(false);
	let lockedParts = $state(false);
</script>

<svelte:head>
	<title>Stats · {player.profile?.username ?? player.username} · Skill Issue</title>
</svelte:head>

{#snippet tile(label: string, value: string, note?: string)}
	<div class="flex flex-col gap-0.5 card preset-filled-surface-100-900 p-4">
		<span class="text-sm text-muted">{label}</span>
		<span class="text-2xl font-bold tabular-nums">{value}</span>
		{#if note}<span class="text-xs text-muted">{note}</span>{/if}
	</div>
{/snippet}

{#snippet endingList(title: string, rows: ReturnType<typeof endings>['win'])}
	<div class="flex flex-col gap-2">
		<h3 class="[font-family:inherit] text-sm font-semibold">{title}</h3>
		{#if rows.length}
			<ul class="flex flex-col gap-1.5">
				{#each rows as row (row.ending)}
					<li class="grid grid-cols-[8.5rem_1fr_2.75rem] items-center gap-2 text-sm">
						<span>{ENDING_LABELS[row.ending]}</span>
						<span class="h-2 overflow-hidden rounded-full bg-surface-200-800" aria-hidden="true">
							<span
								class="block h-full rounded-full bg-primary-500"
								style:width="{row.share * 100}%"
							></span>
						</span>
						<span class="text-right text-muted tabular-nums">{pct(row.share)}</span>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="text-sm text-muted">None yet.</p>
		{/if}
	</div>
{/snippet}

{#if player.status === 'loading' && !games.length}
	<p class="flex items-center gap-2 text-muted">
		<LoaderCircle class="size-4 animate-spin" /> Loading…
	</p>
{:else if !games.length}
	<p class="card preset-filled-surface-100-900 p-5 text-muted">
		No games in the last few months{player.timeControl === 'all'
			? ''
			: ` at ${player.timeControl}`}.
	</p>
{:else}
	<div class="page-enter flex flex-col gap-4">
		{#if takeaways.length}
			<section
				class="flex flex-col gap-3 card preset-filled-surface-100-900 p-5"
				aria-labelledby="takeaways"
			>
				<h2 id="takeaways" class="flex items-center gap-2 h4">
					<Lightbulb class="size-5 text-accent-icon" aria-hidden="true" /> What your games say
				</h2>
				<ul class="flex list-disc flex-col gap-1.5 pl-5">
					{#each takeaways as text (text)}<li>{text}</li>{/each}
				</ul>
			</section>
		{/if}

		<div class="grid grid-cols-2 gap-3 md:grid-cols-4">
			{@render tile('Games', String(all.games), `${all.wins}W · ${all.draws}D · ${all.losses}L`)}
			{@render tile('Score', pct(all.score), 'points per game')}
			{#if rating}
				{@render tile(
					`Rating (${ratingClass})`,
					String(rating.now),
					`${signed(rating.change)} since ${date(series[0].at)}`
				)}
				{@render tile('Peak', String(rating.peak), `in these ${plural(series.length, 'game')}`)}
			{/if}
		</div>

		{#if series.length > 1}
			<figure class="flex flex-col gap-2 card preset-filled-surface-100-900 p-5">
				<figcaption class="flex flex-col gap-0.5">
					<span class="font-semibold">Rating over time</span>
					<span class="text-sm text-muted">
						{ratingClass} games{player.timeControl === 'all' ? ', your most played' : ''}.
					</span>
				</figcaption>
				<div class="h-48">
					<LineChart
						data={series}
						x="at"
						y="rating"
						yDomain={[
							Math.floor((Math.min(...series.map((r) => r.rating)) - 25) / 50) * 50,
							Math.ceil(((rating?.peak ?? 0) + 25) / 50) * 50
						]}
						series={[{ key: 'rating', label: 'Rating', color: 'var(--color-primary-500)' }]}
						legend={false}
						props={{
							spline: { class: 'stroke-2' },
							xAxis: { format: (d: Date) => date(d) },
							yAxis: { format: (v: number) => String(v) }
						}}
						tooltipContext={{
							locked: lockedRating,
							hideDelay: 300,
							onclick: () => (lockedRating = !lockedRating)
						}}
					/>
				</div>
			</figure>
		{/if}

		<div class="grid gap-4 md:grid-cols-2">
			<section class="flex flex-col gap-3 card preset-filled-surface-100-900 p-5">
				<h2 class="[font-family:inherit] text-base font-semibold">By colour</h2>
				{#each [{ label: 'As White', id: 'white' }, { label: 'As Black', id: 'black' }] as const as side (side.id)}
					<div class="flex flex-col gap-1">
						<span class="flex justify-between text-sm font-medium"
							>{side.label}
							<span class="text-muted tabular-nums">{plural(colors[side.id].games, 'game')}</span
							></span
						>
						<RecordBar games={games.filter((g) => g.color === side.id)} />
					</div>
				{/each}
			</section>

			<section class="flex flex-col gap-3 card preset-filled-surface-100-900 p-5">
				<h2 class="[font-family:inherit] text-base font-semibold">By opponent</h2>
				{#each STRENGTHS as s (s.id)}
					<div class="flex flex-col gap-1">
						<span class="flex justify-between text-sm font-medium"
							>{s.label} <span class="font-normal text-muted">{s.note}</span></span
						>
						{#if strength[s.id].games}
							<RecordBar
								games={games.filter((g) => {
									const gap = g.opponent.rating - g.rating;
									return s.id === 'higher'
										? gap >= 100
										: s.id === 'lower'
											? gap <= -100
											: Math.abs(gap) < 100;
								})}
							/>
						{:else}
							<p class="text-xs text-muted">No games.</p>
						{/if}
					</div>
				{/each}
			</section>

			<section class="flex flex-col gap-4 card preset-filled-surface-100-900 p-5">
				<div class="flex flex-col gap-0.5">
					<h2 class="[font-family:inherit] text-base font-semibold">How games end</h2>
					{#if ends.known < all.games}
						<p class="text-xs text-muted">
							From {ends.known} of {all.games} games; older ones fill in on the next load.
						</p>
					{/if}
				</div>
				{@render endingList('Your wins', ends.win)}
				{@render endingList('Your losses', ends.loss)}
				{#if ends.draw.length}{@render endingList('Draws', ends.draw)}{/if}
			</section>

			<div class="flex flex-col gap-4">
				{#if partRows.length > 1}
					<figure class="flex flex-col gap-2 card preset-filled-surface-100-900 p-5">
						<figcaption class="flex flex-col gap-0.5">
							<span class="font-semibold">Score by time of day</span>
							<span class="text-sm text-muted">
								{DAY_PARTS.filter((p) => parts.some((x) => x.id === p.id))
									.map((p) => `${p.label} ${p.hours}`)
									.join(' · ')}
							</span>
						</figcaption>
						<div class="h-36">
							<BarChart
								data={partRows}
								x="label"
								y="score"
								yDomain={[0, 100]}
								series={[{ key: 'score', label: '% score', color: 'var(--color-primary-500)' }]}
								legend={false}
								props={{ bars: { radius: 4, rounded: 'top' }, yAxis: { ticks: [0, 50, 100] } }}
								tooltipContext={{
									locked: lockedParts,
									hideDelay: 300,
									onclick: () => (lockedParts = !lockedParts)
								}}
							/>
						</div>
					</figure>
				{/if}

				<section class="flex flex-col gap-2 card preset-filled-surface-100-900 p-5">
					<h2 class="[font-family:inherit] text-base font-semibold">Runs and habits</h2>
					<dl class="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-sm">
						<dt class="text-muted">Longest winning run</dt>
						<dd class="font-semibold tabular-nums">{plural(runs.longestWins, 'game')}</dd>
						<dt class="text-muted">Longest losing run</dt>
						<dd class="font-semibold tabular-nums">{plural(runs.longestLosses, 'game')}</dd>
						{#if runs.current}
							<dt class="text-muted">Right now</dt>
							<dd class="font-semibold tabular-nums">
								{inARow(runs.current.result, runs.current.run)}
							</dd>
						{/if}
						{#if tilt.games >= 5}
							<dt class="text-muted">Score right after a loss</dt>
							<dd class="font-semibold tabular-nums">{pct(tilt.score)}</dd>
						{/if}
						{#if length.win}
							<dt class="text-muted">Average win</dt>
							<dd class="font-semibold tabular-nums">{length.win} moves</dd>
						{/if}
						{#if length.loss}
							<dt class="text-muted">Average loss</dt>
							<dd class="font-semibold tabular-nums">{length.loss} moves</dd>
						{/if}
						{#if best}
							<dt class="text-muted">Best win</dt>
							<dd class="font-semibold tabular-nums">
								<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the game on chess.com or Lichess -->
								<a href={best.id} target="_blank" rel="noopener" class="anchor"
									>{best.opponent.username} ({best.opponent.rating})</a
								>
							</dd>
						{/if}
					</dl>
				</section>
			</div>
		</div>
	</div>
{/if}
