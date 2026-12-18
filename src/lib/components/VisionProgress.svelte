<script lang="ts">
	// Board vision progress: how you're doing on each square (a heatmap on the board), your
	// scores round by round, which files and ranks you know, and the squares you mix up.
	// The numbers come from $lib/visionStats.ts; the charts are LayerChart, themed by Skeleton.
	import { BarChart, LineChart } from 'layerchart';
	import { SegmentedControl } from '@skeletonlabs/skeleton-svelte';
	import { ArrowRight, ChartNoAxesCombined } from '@lucide/svelte';
	import { FILES, RANKS, isLight, type VisionMode } from '$lib/vision';
	import {
		accuracy,
		byLine,
		bySquare,
		confusions,
		AVERAGE_OF,
		accuracyTrend,
		scoreSeries,
		summary,
		weakest,
		type Side,
		type VisionLog
	} from '$lib/visionStats';

	let { log, side }: { log: VisionLog; side: Side } = $props();

	const DRILLS = [
		{ value: 'all', label: 'Both drills' },
		{ value: 'find', label: 'Find' },
		{ value: 'name', label: 'Name' }
	] as const;
	let drill = $state<VisionMode | 'all'>('all');

	let filter = $derived({ mode: drill, side });
	let squares = $derived(bySquare(log, filter));
	let totals = $derived(summary(log, filter));
	let lines = $derived(byLine(log, filter));
	let worst = $derived(weakest(squares));
	let mixups = $derived(confusions(log, filter));
	let scores = $derived(scoreSeries(log, filter));
	let trend = $derived(accuracyTrend(log, filter));
	let lockedAccuracy = $state(false);
	const pct = (a: number | null) => (a === null ? '–' : `${Math.round(a * 100)}%`);
	const lineRows = (rows: typeof lines.files) =>
		rows.map((r) => ({
			label: r.label,
			accuracy: r.tries ? Math.round((r.right / r.tries) * 100) : 0
		}));

	// The board as you see it: rank 8 at the top from White's side, rank 1 from Black's
	let grid = $derived.by(() => {
		const ranks = side === 'white' ? [...RANKS].reverse() : [...RANKS];
		const files = side === 'white' ? [...FILES] : [...FILES].reverse();
		return ranks.flatMap((r) => files.map((f) => f + r));
	});

	// Diverging: red below 70% right, a plain square at 70%, green up to 100%. The square's own
	// shade shows through faintly so the board still reads as a board.
	const MID = 0.7;
	function heat(square: string) {
		const a = accuracy(squares[square]);
		const base = isLight(square)
			? 'light-dark(var(--color-surface-100), var(--color-surface-700))'
			: 'light-dark(var(--color-surface-300), var(--color-surface-800))';
		if (a === null) return `background-color: ${base}`;
		const [hue, strength] =
			a < MID
				? ['var(--color-error-500)', (MID - a) / MID]
				: ['var(--color-success-500)', (a - MID) / (1 - MID)];
		return `background-color: color-mix(in oklch, ${hue} ${Math.round(15 + strength * 65)}%, ${base})`;
	}
	const seconds = (ms: number) => (ms ? `${(ms / 1000).toFixed(1)}s` : '–');

	// Tap-to-pin tooltips on touch (as in Yosan): a tap fires pointerleave before click
	let lockedScores = $state(false);
	let lockedFiles = $state(false);
	let lockedRanks = $state(false);
</script>

<section class="flex flex-col gap-4" aria-labelledby="progress-title">
	<header class="flex flex-wrap items-center justify-between gap-3">
		<h2 id="progress-title" class="flex items-center gap-2 h4">
			<ChartNoAxesCombined class="size-5 text-accent-icon" aria-hidden="true" /> Your progress
			<span class="text-base font-normal text-muted">
				from {side === 'white' ? 'White' : 'Black'}’s side
			</span>
		</h2>
		<SegmentedControl value={drill} onValueChange={(d) => (drill = d.value as VisionMode | 'all')}>
			<SegmentedControl.Label class="sr-only">Which drill</SegmentedControl.Label>
			<SegmentedControl.Control class="gap-1 p-1">
				<SegmentedControl.Indicator class="preset-accent" />
				{#each DRILLS as option (option.value)}
					<SegmentedControl.Item value={option.value} class="btn-sm">
						<SegmentedControl.ItemText class="data-[state=checked]:text-on-accent">
							{option.label}
						</SegmentedControl.ItemText>
						<SegmentedControl.ItemHiddenInput />
					</SegmentedControl.Item>
				{/each}
			</SegmentedControl.Control>
		</SegmentedControl>
	</header>

	{#if !totals.answers}
		<p class="card preset-filled-surface-100-900 p-5 text-muted">
			Play a round and your progress shows up here: how well you know each square, and your scores
			over time.
		</p>
	{:else}
		<dl class="grid grid-cols-2 gap-3 sm:grid-cols-4">
			{#each [{ label: 'Rounds', value: totals.rounds }, { label: 'Best score', value: totals.best }, { label: 'Right', value: pct(totals.accuracy) }, { label: 'Per answer', value: seconds(totals.avgMs) }] as tile (tile.label)}
				<div class="card preset-filled-surface-100-900 p-4">
					<dt class="text-sm text-muted">{tile.label}</dt>
					<dd class="text-2xl font-bold tabular-nums">{tile.value}</dd>
				</div>
			{/each}
		</dl>

		<div class="grid gap-4 md:grid-cols-2">
			<!-- Each square coloured by how often you get it right -->
			<figure class="flex flex-col gap-3 card preset-filled-surface-100-900 p-5">
				<figcaption class="flex flex-col gap-0.5">
					<span class="font-semibold">Square by square</span>
					<span class="text-sm text-muted">
						{totals.seen} of 64 squares asked. Red: often wrong; green: you know it.
					</span>
				</figcaption>
				<div
					class="grid aspect-square w-full grid-cols-8 overflow-hidden rounded-base"
					role="img"
					aria-label="Accuracy on each square; the weakest are listed below"
				>
					{#each grid as square (square)}
						{@const t = squares[square]}
						<div
							class="flex flex-col items-center justify-center leading-none"
							style={heat(square)}
							title={t.tries
								? `${square}: ${t.right} of ${t.tries} right, ${seconds(t.avgMs)} on average`
								: `${square}: not asked yet`}
						>
							<span class="text-[clamp(7px,1.8vw,11px)] text-muted">{square}</span>
							{#if t.tries}
								<span class="text-[clamp(8px,2.2vw,13px)] font-semibold tabular-nums">
									{Math.round((t.right / t.tries) * 100)}
								</span>
							{/if}
						</div>
					{/each}
				</div>
				<div class="flex items-center gap-2 text-xs text-muted" aria-hidden="true">
					<span>0%</span>
					<span
						class="h-2 flex-1 rounded-full"
						style="background: linear-gradient(90deg, color-mix(in oklch, var(--color-error-500) 80%, light-dark(var(--color-surface-200), var(--color-surface-700))), light-dark(var(--color-surface-200), var(--color-surface-700)) 70%, color-mix(in oklch, var(--color-success-500) 80%, light-dark(var(--color-surface-200), var(--color-surface-700))))"
					></span>
					<span>100% right</span>
				</div>
			</figure>

			<div class="flex flex-col gap-4">
				<figure class="flex flex-col gap-2 card preset-filled-surface-100-900 p-5">
					<figcaption class="flex flex-col gap-0.5">
						<span class="font-semibold">Scores, round by round</span>
						<span class="text-sm text-muted">Your last {scores.length} rounds.</span>
					</figcaption>
					{#if scores.length > 1}
						<div class="h-40">
							<LineChart
								data={scores}
								x="round"
								y="score"
								yDomain={[0, null]}
								series={[{ key: 'score', label: 'Score', color: 'var(--color-primary-500)' }]}
								legend={false}
								points
								props={{ spline: { class: 'stroke-2' }, xAxis: { format: (v: number) => `#${v}` } }}
								tooltipContext={{
									locked: lockedScores,
									hideDelay: 300,
									onclick: () => (lockedScores = !lockedScores)
								}}
							/>
						</div>
					{:else}
						<p class="text-sm text-muted">Play another round to see the trend.</p>
					{/if}
				</figure>

				<figure class="flex flex-col gap-2 card preset-filled-surface-100-900 p-5">
					<figcaption class="flex flex-col gap-0.5">
						<span class="font-semibold">Accuracy, round by round</span>
						<span class="text-sm text-muted">
							{#if trend.now !== null}
								{pct(trend.now)} right over your last {AVERAGE_OF} rounds{#if trend.change !== null && Math.abs(trend.change) >= 0.01},
									{trend.change > 0 ? 'up' : 'down'}
									{Math.round(Math.abs(trend.change) * 100)} points on the {AVERAGE_OF} before{/if}.
							{/if}
						</span>
					</figcaption>
					{#if scores.length > 1}
						<div class="h-40">
							<LineChart
								data={scores}
								x="round"
								yDomain={[0, 1]}
								series={[
									{
										key: 'accuracy',
										label: 'Each round',
										color: 'var(--color-surface-400)'
									},
									{
										key: 'average',
										label: `Last ${AVERAGE_OF} rounds`,
										color: 'var(--color-primary-500)'
									}
								]}
								legend
								props={{
									spline: { class: 'stroke-2' },
									xAxis: { format: (v: number) => `#${v}` },
									yAxis: { format: (v: number) => `${Math.round(v * 100)}%` },
									tooltip: { item: { format: (v: number) => pct(v) } }
								}}
								tooltipContext={{
									locked: lockedAccuracy,
									hideDelay: 300,
									onclick: () => (lockedAccuracy = !lockedAccuracy)
								}}
							/>
						</div>
					{:else}
						<p class="text-sm text-muted">Play another round to see the trend.</p>
					{/if}
				</figure>

				<div class="grid grid-cols-2 gap-4">
					{#each [{ title: 'By file', rows: lines.files, get: () => lockedFiles, set: () => (lockedFiles = !lockedFiles) }, { title: 'By rank', rows: lines.ranks, get: () => lockedRanks, set: () => (lockedRanks = !lockedRanks) }] as chart (chart.title)}
						<figure class="flex flex-col gap-2 card preset-filled-surface-100-900 p-4">
							<figcaption class="text-sm font-semibold">{chart.title}, % right</figcaption>
							<div class="h-32">
								<BarChart
									data={lineRows(chart.rows)}
									x="label"
									y="accuracy"
									yDomain={[0, 100]}
									series={[
										{ key: 'accuracy', label: '% right', color: 'var(--color-primary-500)' }
									]}
									legend={false}
									props={{ bars: { radius: 4, rounded: 'top' }, yAxis: { ticks: [0, 50, 100] } }}
									tooltipContext={{ locked: chart.get(), hideDelay: 300, onclick: chart.set }}
								/>
							</div>
						</figure>
					{/each}
				</div>
			</div>
		</div>

		{#if worst.length || mixups.length}
			<div class="grid gap-4 sm:grid-cols-2">
				{#if worst.length}
					<section class="flex flex-col gap-2 card preset-filled-surface-100-900 p-5">
						<h3 class="[font-family:inherit] text-base font-semibold">Squares to work on</h3>
						<ol class="flex flex-col gap-1.5">
							{#each worst as w (w.square)}
								<li class="flex items-center justify-between gap-3 tabular-nums">
									<span class="badge preset-tonal font-semibold">{w.square}</span>
									<span class="text-sm text-muted">
										{w.right} of {w.tries} right · {seconds(w.avgMs)}
									</span>
								</li>
							{/each}
						</ol>
					</section>
				{/if}
				{#if mixups.length}
					<section class="flex flex-col gap-2 card preset-filled-surface-100-900 p-5">
						<h3 class="[font-family:inherit] text-base font-semibold">Squares you mix up</h3>
						<ol class="flex flex-col gap-1.5">
							{#each mixups as m (m.target + m.answer)}
								<li class="flex items-center justify-between gap-3 tabular-nums">
									<span class="flex items-center gap-2">
										<span class="badge preset-tonal font-semibold">{m.target}</span>
										<ArrowRight class="size-4 text-muted" aria-label="answered as" />
										<span class="badge preset-tonal font-semibold text-tint-error">{m.answer}</span>
									</span>
									<span class="text-sm text-muted">{m.times}×</span>
								</li>
							{/each}
						</ol>
					</section>
				{/if}
			</div>
		{/if}
	{/if}
</section>
