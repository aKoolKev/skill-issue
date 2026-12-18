<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { Chess } from 'chess.js';
	import { resolve } from '$app/paths';
	import { Dialog, Portal, Progress, SegmentedControl } from '@skeletonlabs/skeleton-svelte';
	import { ArrowLeft, Bird, Check, Eye, Play, RotateCcw, Target, Timer } from '@lucide/svelte';
	import Board from '$lib/components/Board.svelte';
	import Spinner from '$lib/components/Spinner.svelte';
	import { load, readLocal, save, writeLocal } from '$lib/storage';
	import { buzz } from '$lib/haptics';
	import { DIFFICULTIES, isSolverMove, puzzleBatch, type Difficulty } from '$lib/puzzles';
	import {
		SET_SIZES,
		THEMES,
		clock,
		isWoodSet,
		newSet,
		nextPuzzle,
		recordSolve,
		startCycle,
		summarize,
		targetMs,
		type Theme,
		type WoodSet
	} from '$lib/woodpecker';

	// The Woodpecker Method ($lib/woodpecker.ts): one set of Lichess puzzles, solved in cycles,
	// each one faster, until the patterns come without thinking. The set and its cycles stay on
	// this device.
	const KEY = 'woodpecker';

	let set = $state<WoodSet | null>(null);
	let ready = $state(false);
	let building = $state(false);
	let error = $state('');
	let confirmNew = $state(false);
	let abort = new AbortController();

	let theme = $state<Theme>(readLocal<Theme>('woodpecker-theme', 'mix'));
	let size = $state<number>(readLocal<number>('woodpecker-size', 20));
	let difficulty = $state<Difficulty>(readLocal<Difficulty>('woodpecker-difficulty', 'easier'));

	onMount(async () => {
		const saved = await load<unknown>(KEY);
		if (isWoodSet(saved)) set = saved;
		ready = true;
	});
	onDestroy(() => {
		abort.abort();
		clearTimeout(replyTimer);
		clearInterval(ticker);
	});

	async function build() {
		building = true;
		error = '';
		writeLocal('woodpecker-theme', theme);
		writeLocal('woodpecker-size', size);
		writeLocal('woodpecker-difficulty', difficulty);
		try {
			const puzzles = await puzzleBatch({
				angle: theme,
				difficulty,
				nb: size,
				signal: abort.signal
			});
			persist(newSet(puzzles, theme, difficulty));
			confirmNew = false;
		} catch (e) {
			if (!abort.signal.aborted) error = e instanceof Error ? e.message : 'Lichess didn’t answer';
		} finally {
			building = false;
		}
	}

	function persist(next: WoodSet) {
		set = next;
		void save(KEY, $state.snapshot(next));
	}

	const cycles = $derived(set ? summarize(set) : []);
	const running = $derived(Boolean(set && set.cycles.at(-1) && !set.cycles.at(-1)!.finished));
	const current = $derived(set && running ? nextPuzzle(set) : null);
	const lastDone = $derived(cycles.filter((c) => c.finished).at(-1));
	const target = $derived(set ? targetMs(lastDone, set.puzzles.length) : undefined);
	const themeLabel = (value: string) => THEMES.find((t) => t.value === value)?.label ?? value;

	// ── Solving one puzzle ──────────────────────────────────────────────
	// The board walks the puzzle's line: your moves are checked, the other side's play by
	// themselves. A wrong move is a slip (the puzzle counts as missed this cycle); try again or
	// Show me. Time counts only while the page is in view.
	let ply = $state(0);
	let slipped = $state(false);
	let wrong = $state(false);
	let showMove = $state(false);
	let revision = $state(0);
	let spent = $state(0);
	let lastTick = 0;
	let ticker: ReturnType<typeof setInterval> | undefined;
	let replyTimer: ReturnType<typeof setTimeout> | undefined;
	let shownId = '';

	const fen = $derived.by(() => {
		if (!current) return '';
		return positionAt(ply);
	});
	function positionAt(at: number) {
		if (!current) return '';
		return at === 0 ? current.fen : (steps[at - 1]?.fen ?? current.fen);
	}
	// The positions after each move of the line, worked out once per puzzle
	const steps = $derived.by(() => {
		if (!current) return [] as { fen: string; lastMove: [string, string] }[];
		return lineSteps(current.fen, current.solution);
	});
	const lastMove = $derived.by((): [string, string] | undefined => {
		if (!current) return undefined;
		if (ply > 0) return steps[ply - 1]?.lastMove;
		const m = current.lastMove;
		return m ? [m.slice(0, 2), m.slice(2, 4)] : undefined;
	});
	const arrows = $derived(
		current && showMove && current.solution[ply]
			? [
					{
						from: current.solution[ply].slice(0, 2),
						to: current.solution[ply].slice(2, 4),
						color: 'green' as const
					}
				]
			: []
	);

	function lineSteps(start: string, solution: string[]) {
		const chess = new Chess(start);
		return solution.map((uci) => {
			const move = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
			return { fen: chess.fen(), lastMove: [move.from, move.to] as [string, string] };
		});
	}

	// A new puzzle on the board: reset the try and its clock
	$effect(() => {
		const id = current?.id ?? '';
		if (id === shownId) return;
		shownId = id;
		ply = 0;
		slipped = false;
		wrong = false;
		showMove = false;
		spent = 0;
		lastTick = performance.now();
		revision += 1;
	});

	// The cycle's clock: only while a puzzle is up and the page is in view
	$effect(() => {
		clearInterval(ticker);
		if (!current) return;
		lastTick = performance.now();
		ticker = setInterval(() => {
			const now = performance.now();
			if (document.visibilityState === 'visible') spent += now - lastTick;
			lastTick = now;
		}, 250);
		return () => clearInterval(ticker);
	});

	const cycleSoFar = $derived(
		set && running
			? Object.values(set.cycles.at(-1)!.solves).reduce((sum, s) => sum + s.ms, 0) + spent
			: 0
	);
	const doneInCycle = $derived(set && running ? Object.keys(set.cycles.at(-1)!.solves).length : 0);

	function play(uci: string) {
		if (!current || !set) return;
		if (!isSolverMove(current, ply, uci)) {
			buzz('wrong');
			slipped = true;
			wrong = true;
			revision += 1;
			return;
		}
		wrong = false;
		showMove = false;
		// A mate that isn't the puzzle's own move still ends it
		const ends = ply + 1 >= current.solution.length || uci !== current.solution[ply];
		if (ends) {
			finish();
			return;
		}
		buzz('right');
		ply += 1;
		replyTimer = setTimeout(() => {
			ply += 1;
			revision += 1;
		}, 350);
	}

	function finish() {
		if (!current || !set) return;
		buzz('win');
		const solve = { right: !slipped, ms: Math.round(spent) };
		persist(recordSolve(set, current.id, solve));
	}

	function reveal() {
		showMove = true;
		slipped = true;
	}

	function begin() {
		if (set) persist(startCycle(set));
	}
</script>

<svelte:head>
	<title>Woodpecker · Skill Issue</title>
</svelte:head>

{#snippet segments(
	label: string,
	value: string,
	options: readonly { value: string; label: string }[],
	onchange: (v: string) => void
)}
	<SegmentedControl {value} onValueChange={(d) => d.value && onchange(d.value)}>
		<SegmentedControl.Label class="text-sm font-medium">{label}</SegmentedControl.Label>
		<SegmentedControl.Control>
			<SegmentedControl.Indicator />
			{#each options as o (o.value)}
				<SegmentedControl.Item value={o.value}>
					<SegmentedControl.ItemText>{o.label}</SegmentedControl.ItemText>
					<SegmentedControl.ItemHiddenInput />
				</SegmentedControl.Item>
			{/each}
		</SegmentedControl.Control>
	</SegmentedControl>
{/snippet}

{#snippet setup()}
	<div class="flex flex-col gap-4">
		<div class="flex flex-col gap-2">
			<p class="text-sm font-medium">Theme</p>
			<div class="flex flex-wrap gap-2">
				{#each THEMES as t (t.value)}
					<button
						type="button"
						class="chip {theme === t.value ? 'preset-accent' : 'preset-tonal'}"
						aria-pressed={theme === t.value}
						onclick={() => (theme = t.value)}>{t.label}</button
					>
				{/each}
			</div>
		</div>
		{@render segments(
			'Difficulty',
			difficulty,
			DIFFICULTIES,
			(v) => (difficulty = v as Difficulty)
		)}
		{@render segments(
			'Puzzles in the set',
			String(size),
			SET_SIZES.map((n) => ({ value: String(n), label: String(n) })),
			(v) => (size = Number(v))
		)}
		{#if error}<p class="text-sm text-tint-error" role="alert">
				Couldn’t get puzzles from Lichess ({error}).
			</p>{/if}
		<button type="button" class="btn-primary self-start" disabled={building} onclick={build}>
			{#if building}<Spinner class="size-4" /> Getting puzzles…{:else}<Play class="size-4" /> Build my
				set{/if}
		</button>
	</div>
{/snippet}

<main class="page-enter mx-auto flex max-w-5xl flex-col gap-5 px-4 py-6 md:py-8">
	<a href={resolve('/tools')} class="btn self-start btn-sm hover:preset-tonal">
		<ArrowLeft class="size-4" /> Tools
	</a>

	<header class="flex flex-col gap-1">
		<h1 class="flex items-center gap-3 h3">
			<Bird class="size-7 text-accent-icon" aria-hidden="true" /> Woodpecker
		</h1>
		<!-- During a cycle the board, prompt and clock fit one phone screen without it -->
		{#if !current}
			<p class="max-w-prose text-muted">
				Solve the same set of puzzles again and again, each round faster than the last. By the third
				or fourth time you stop working the tactics out and start seeing them, which is what happens
				in a real game.
			</p>
		{/if}
	</header>

	{#if !ready}
		<p class="flex items-center gap-2 text-muted"><Spinner /> Opening…</p>
	{:else if !set}
		<section class="flex max-w-xl flex-col gap-4 card preset-filled-surface-100-900 p-5">
			<div class="flex flex-col gap-1">
				<h2 class="h4">Build a set</h2>
				<p class="text-sm text-muted">
					Start easier than feels right: speed comes from knowing the answers cold. A set of 20
					takes about 15 minutes the first time.
				</p>
			</div>
			{@render setup()}
		</section>
	{:else if current}
		<div class="grid gap-4 md:grid-cols-[minmax(0,28rem)_1fr] md:gap-6">
			<Board
				class="mx-auto w-full max-w-[max(16rem,calc(100dvh-20rem))] md:max-w-none"
				{fen}
				orientation={current.solver}
				movable={ply % 2 === 0 ? current.solver : undefined}
				{lastMove}
				{arrows}
				{revision}
				onmove={play}
			/>
			<div class="flex min-w-0 flex-col gap-4">
				<Progress value={doneInCycle} max={set.puzzles.length} class="flex flex-col gap-1.5">
					<div class="flex items-center justify-between text-sm text-muted tabular-nums">
						<Progress.Label
							>Cycle {cycles.length} · puzzle {doneInCycle + 1} of {set.puzzles
								.length}</Progress.Label
						>
						<span class="flex items-center gap-1"
							><Timer class="size-4" aria-hidden="true" />
							{clock(cycleSoFar)}{#if target}
								<span class="text-muted"> / aim {clock(target)}</span>{/if}</span
						>
					</div>
					<Progress.Track class="h-2">
						<Progress.Range class="bg-primary-500 transition-[width] duration-300" />
					</Progress.Track>
				</Progress>
				<section
					class="flex flex-col gap-3 card preset-filled-surface-100-900 p-5"
					aria-live="polite"
				>
					{#key revision}
						<p class="font-semibold {wrong ? 'shake text-tint-error' : ''}">
							{#if ply % 2 === 1}
								<span class="text-muted">Their reply…</span>
							{:else if wrong}
								Not it. Try again.
							{:else if ply === 0}
								{current.solver === 'white' ? 'White' : 'Black'} to play and win.
							{:else}
								Keep going.
							{/if}
						</p>
					{/key}
					<p class="text-sm text-muted">
						{themeLabel(set.theme)} · Lichess puzzle, rated {current.rating}{#if slipped}
							· counts as missed this cycle{/if}
					</p>
					{#if ply % 2 === 0}
						<button
							type="button"
							class="btn-ghost self-start btn-sm"
							disabled={showMove}
							onclick={reveal}><Eye class="size-4" /> Show me</button
						>
					{/if}
				</section>
			</div>
		</div>
	{:else}
		<section class="flex flex-col gap-4 card preset-filled-surface-100-900 p-5">
			<div class="flex flex-col gap-1">
				<h2 class="h4">
					{#if lastDone}Cycle {lastDone.number} done{:else}Your set is ready{/if}
				</h2>
				<p class="text-sm text-muted">
					{set.puzzles.length} puzzles · {themeLabel(set.theme)} · {DIFFICULTIES.find(
						(d) => d.value === set!.difficulty
					)?.label}
				</p>
			</div>
			{#if cycles.length}
				<table class="w-full max-w-md text-sm tabular-nums">
					<thead class="text-left text-muted">
						<tr>
							<th class="py-1 font-medium">Cycle</th>
							<th class="py-1 font-medium">Time</th>
							<th class="py-1 font-medium">Solved clean</th>
						</tr>
					</thead>
					<tbody>
						{#each cycles as c, i (c.number)}
							<tr class="border-t border-surface-200-800">
								<td class="py-1.5">{c.number}</td>
								<td class="py-1.5">
									{clock(c.ms)}{#if i > 0 && cycles[i - 1].ms}
										<span class="text-muted">
											({Math.round((c.ms / cycles[i - 1].ms) * 100)}% of the last)</span
										>{/if}
								</td>
								<td class="py-1.5">{c.right} / {c.done}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			{/if}
			{#if target}
				<p class="flex items-center gap-2">
					<Target class="size-4 text-accent-icon" aria-hidden="true" /> Next, aim for {clock(
						target
					)}: about half the time. Take a day or two off between cycles.
				</p>
			{/if}
			<div class="flex flex-wrap gap-2">
				<button type="button" class="btn-primary" onclick={begin}>
					{#if cycles.length}<RotateCcw class="size-4" /> Start cycle {cycles.length +
							1}{:else}<Play class="size-4" /> Start cycle 1{/if}
				</button>
				<button type="button" class="btn-outline" onclick={() => (confirmNew = true)}>
					New set
				</button>
			</div>
			{#if lastDone && lastDone.right === lastDone.done && lastDone.ms <= set.puzzles.length * 5000}
				<p class="flex items-center gap-2 text-sm">
					<Check class="size-4 text-accent-icon" aria-hidden="true" /> Every puzzle clean at under five
					seconds each: this set is learned. Build a harder one.
				</p>
			{/if}
		</section>
	{/if}
</main>

<Dialog open={confirmNew} onOpenChange={(d) => (confirmNew = d.open)}>
	<Portal>
		<Dialog.Backdrop class="fixed inset-0 z-50 bg-surface-50-950/60 backdrop-blur-xs" />
		<Dialog.Positioner class="fixed inset-0 z-50 flex items-center justify-center p-4">
			<Dialog.Content
				class="flex max-h-[90dvh] w-full max-w-md flex-col gap-4 overflow-y-auto card preset-filled-surface-100-900 p-6 shadow-2xl"
			>
				<div class="flex flex-col gap-1">
					<Dialog.Title class="h4">Build a new set?</Dialog.Title>
					<Dialog.Description class="text-sm text-muted">
						It replaces this set and its {cycles.length}
						{cycles.length === 1 ? 'cycle' : 'cycles'} on this device.
					</Dialog.Description>
				</div>
				{@render setup()}
				<Dialog.CloseTrigger class="btn-outline self-start">Keep this set</Dialog.CloseTrigger>
			</Dialog.Content>
		</Dialog.Positioner>
	</Portal>
</Dialog>
