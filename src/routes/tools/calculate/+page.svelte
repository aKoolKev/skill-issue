<script lang="ts">
	import { onDestroy } from 'svelte';
	import { resolve } from '$app/paths';
	import { SegmentedControl } from '@skeletonlabs/skeleton-svelte';
	import { ArrowLeft, ArrowRight, Brain, Check, Eye, RotateCcw, X } from '@lucide/svelte';
	import Board from '$lib/components/Board.svelte';
	import ClearableInput from '$lib/components/ClearableInput.svelte';
	import LineSteps from '$lib/components/LineSteps.svelte';
	import Spinner from '$lib/components/Spinner.svelte';
	import { readLocal, writeLocal } from '$lib/storage';
	import { buzz } from '$lib/haptics';
	import {
		DIFFICULTIES,
		nextPuzzle,
		numberedLine,
		solutionSteps,
		type Difficulty,
		type Puzzle
	} from '$lib/puzzles';
	import { gradeLine, parseLine, solverMoves, type Graded } from '$lib/calculate';

	// Calculation drill ($lib/calculate.ts): a Lichess puzzle with a long forcing line. The board
	// doesn't move: work the line out in your head, type all of it (your moves and the replies),
	// then compare it with the puzzle's and step through it on the board.
	const DEPTHS = [
		{ value: 'long', label: '3 moves' },
		{ value: 'veryLong', label: '4+ moves' }
	];
	let depth = $state(readLocal<string>('calculate-depth', 'long'));
	let difficulty = $state<Difficulty>(readLocal<Difficulty>('calculate-difficulty', 'normal'));
	let puzzle = $state<Puzzle | null>(null);
	let upcoming: Promise<Puzzle> | null = null;
	let error = $state('');
	let text = $state('');
	let result = $state<Graded | null>(null);
	let step = $state(-1);
	let solved = $state(0);
	let tried = $state(0);
	let started = $state(0);
	let now = $state(0);
	let took = $state(0);
	let abort = new AbortController();
	const clock = setInterval(() => (now = Date.now()), 1000);
	onDestroy(() => {
		abort.abort();
		clearInterval(clock);
	});

	const typed = $derived(puzzle ? parseLine(puzzle.fen, text) : []);
	const legal = $derived(typed.filter((m) => m.san).length);
	const steps = $derived(puzzle && result ? solutionSteps(puzzle) : []);
	const shownFen = $derived(step >= 0 && steps[step] ? steps[step].fen : (puzzle?.fen ?? ''));
	const lastMove = $derived.by((): [string, string] | undefined => {
		if (step >= 0 && steps[step]) return steps[step].lastMove;
		const m = puzzle?.lastMove;
		return m ? [m.slice(0, 2), m.slice(2, 4)] : undefined;
	});
	const seconds = $derived(Math.max(0, Math.round(((result ? took : now) - started) / 1000)));
	const time = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
	const side = (p: Puzzle) => (p.solver === 'white' ? 'White' : 'Black');

	const request = () => nextPuzzle({ angle: depth, difficulty, signal: abort.signal });
	async function load() {
		error = '';
		result = null;
		step = -1;
		text = '';
		puzzle = null;
		try {
			const next = upcoming ?? request();
			upcoming = null;
			puzzle = await next;
			started = now = Date.now();
		} catch (e) {
			if (!abort.signal.aborted) error = e instanceof Error ? e.message : 'Lichess didn’t answer';
		}
	}
	load();

	function choose(key: string, apply: () => void) {
		apply();
		writeLocal(key, key === 'calculate-depth' ? depth : difficulty);
		upcoming = null;
		load();
	}

	function check(giveUp = false) {
		if (!puzzle || result) return;
		took = Date.now();
		result = giveUp ? { matched: 0, complete: false, wrongAt: null } : gradeLine(puzzle, typed);
		tried += 1;
		if (result.complete) solved += 1;
		buzz(result.complete ? 'right' : 'wrong');
		upcoming = request();
		upcoming.catch(() => {});
	}
</script>

<svelte:head>
	<title>Calculation drill · Skill Issue</title>
</svelte:head>

<main class="page-enter mx-auto flex max-w-5xl flex-col gap-5 px-4 py-6 md:py-8">
	<a href={resolve('/tools')} class="btn self-start btn-sm hover:preset-tonal">
		<ArrowLeft class="size-4" /> Tools
	</a>

	<header class="flex flex-col gap-1">
		<h1 class="flex items-center gap-3 h3">
			<Brain class="size-7 text-accent-icon" aria-hidden="true" /> Calculation drill
		</h1>
		<p class="max-w-prose text-muted">
			A forcing line, several moves deep. The pieces don’t move: see the whole line in your head,
			type it, then check it.
		</p>
	</header>

	<!-- Phones: the settings go under the drill, so the board and the line box come first -->
	<div class="order-last flex flex-wrap items-center gap-3 md:order-none">
		<SegmentedControl
			value={depth}
			onValueChange={(d) => choose('calculate-depth', () => (depth = d.value ?? 'long'))}
		>
			<SegmentedControl.Label class="sr-only">How deep</SegmentedControl.Label>
			<SegmentedControl.Control>
				<SegmentedControl.Indicator />
				{#each DEPTHS as d (d.value)}
					<SegmentedControl.Item value={d.value}>
						<SegmentedControl.ItemText>{d.label}</SegmentedControl.ItemText>
						<SegmentedControl.ItemHiddenInput />
					</SegmentedControl.Item>
				{/each}
			</SegmentedControl.Control>
		</SegmentedControl>
		<SegmentedControl
			value={difficulty}
			onValueChange={(d) =>
				choose('calculate-difficulty', () => (difficulty = d.value as Difficulty))}
		>
			<SegmentedControl.Label class="sr-only">Difficulty</SegmentedControl.Label>
			<SegmentedControl.Control>
				<SegmentedControl.Indicator />
				{#each DIFFICULTIES as d (d.value)}
					<SegmentedControl.Item value={d.value}>
						<SegmentedControl.ItemText>{d.label}</SegmentedControl.ItemText>
						<SegmentedControl.ItemHiddenInput />
					</SegmentedControl.Item>
				{/each}
			</SegmentedControl.Control>
		</SegmentedControl>
		<p class="text-sm text-muted tabular-nums sm:ml-auto">Seen in full: {solved} of {tried}</p>
	</div>

	{#if error}
		<div class="flex flex-col items-start gap-3 card preset-filled-surface-100-900 p-5">
			<p>Couldn’t get a position from Lichess ({error}).</p>
			<button type="button" class="btn preset-tonal" onclick={load}>
				<RotateCcw class="size-4" /> Try again
			</button>
		</div>
	{:else if !puzzle}
		<p class="flex items-center gap-2 text-muted"><Spinner /> Finding a position…</p>
	{:else}
		<div class="grid gap-4 md:grid-cols-[minmax(0,28rem)_1fr] md:gap-6">
			<Board
				class="mx-auto w-full max-w-[max(16rem,calc(100dvh-22rem))] md:max-w-none"
				fen={shownFen}
				orientation={puzzle.solver}
				{lastMove}
			/>
			<div class="flex min-w-0 flex-col gap-3">
				<div class="flex flex-col gap-1">
					<p class="text-sm text-muted tabular-nums">
						Lichess puzzle, rated {puzzle.rating} · {result ? 'Took' : 'Thinking for'}
						{time(seconds)}
					</p>
					<h2 class="text-lg font-semibold md:h4">
						{side(puzzle)} to move. Find a {solverMoves(puzzle.solution.length)}-move forcing line.
					</h2>
				</div>

				{#if !result}
					<form
						class="flex flex-col gap-2"
						onsubmit={(e) => {
							e.preventDefault();
							if (legal) check();
						}}
					>
						<label for="calc-line" class="text-sm font-medium">
							The whole line: your moves and the replies
						</label>
						<ClearableInput
							id="calc-line"
							clearLabel="Clear the line"
							placeholder="e.g. Qxf7+ Kxf7 Ng5+"
							autocapitalize="off"
							autocorrect="off"
							spellcheck={false}
							aria-describedby="calc-preview"
							bind:value={text}
						/>
						<ol
							id="calc-preview"
							class="flex min-h-7 flex-wrap gap-1 font-mono text-sm"
							aria-label="Your line so far"
						>
							{#each typed as move, i (i)}
								<li
									class="chip {move.san ? 'preset-tonal' : 'bg-error-500/15'}"
									title={move.san ? undefined : 'Not a legal move here'}
								>
									{move.san ?? move.text}{#if !move.san}<span class="sr-only">
											(not legal here)</span
										>{/if}
								</li>
							{/each}
						</ol>
						<div class="flex flex-wrap gap-2">
							<button type="submit" class="btn preset-accent" disabled={!legal}>
								<Check class="size-4" /> Check my line
							</button>
							<button type="button" class="btn hover:preset-tonal" onclick={() => check(true)}>
								<Eye class="size-4" /> Show the answer
							</button>
						</div>
					</form>
				{:else}
					<div
						class="flex flex-col gap-2 card p-4 {result.complete
							? 'bg-success-500/15'
							: 'bg-error-500/15'}"
						aria-live="polite"
					>
						<div class="flex items-center justify-between gap-3">
							<p class="flex items-center gap-2 font-semibold">
								{#if result.complete}<Check class="size-5" /> You saw all of it{:else}<X
										class="size-5"
									/>
									{legal
										? `${result.matched} of ${puzzle.solution.length} moves right (yours and the replies)`
										: 'Here’s the line'}{/if}
							</p>
							<button type="button" class="btn shrink-0 preset-accent" onclick={load}>
								Next <ArrowRight class="size-4" />
							</button>
						</div>
						{#if result.wrongAt !== null && result.wrongAt < puzzle.solution.length && typed[result.wrongAt]}
							<p class="text-sm">
								You had <strong class="font-mono"
									>{typed[result.wrongAt].san ?? typed[result.wrongAt].text}</strong
								>
								where the line goes
								<strong class="font-mono">{puzzle.solutionSan[result.wrongAt]}</strong
								>{result.wrongAt % 2
									? ': a reply you didn’t expect. Check every forcing answer before you go deeper.'
									: '.'}
							</p>
						{:else if !result.complete && legal}
							<p class="text-sm">Your line stops early. The rest is below.</p>
						{/if}
						<p class="font-mono text-sm">{numberedLine(puzzle.fen, puzzle.solutionSan)}</p>
					</div>
					<div class="card preset-filled-surface-100-900 p-4">
						<LineSteps start={puzzle.fen} moves={steps} bind:step label="Step through it" />
					</div>
				{/if}
			</div>
		</div>
	{/if}
</main>
