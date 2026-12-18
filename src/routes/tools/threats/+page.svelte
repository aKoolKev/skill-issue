<script lang="ts">
	import { onDestroy } from 'svelte';
	import { resolve } from '$app/paths';
	import { SegmentedControl } from '@skeletonlabs/skeleton-svelte';
	import { ArrowLeft, ArrowRight, Check, Eye, RotateCcw, ShieldAlert, X } from '@lucide/svelte';
	import Board from '$lib/components/Board.svelte';
	import LineSteps from '$lib/components/LineSteps.svelte';
	import Spinner from '$lib/components/Spinner.svelte';
	import { readLocal, writeLocal } from '$lib/storage';
	import { buzz } from '$lib/haptics';
	import {
		DIFFICULTIES,
		isFirstMove,
		nextPuzzle,
		solutionSteps,
		type Difficulty,
		type Puzzle
	} from '$lib/puzzles';

	// Threat spotter: a position right after a move that loses something (a Lichess puzzle, seen
	// from the side that just blundered). You played that move; play your opponent's best reply.
	// It trains the check before every move: what does this allow?
	let difficulty = $state<Difficulty>(readLocal<Difficulty>('threats-difficulty', 'normal'));
	let puzzle = $state<Puzzle | null>(null);
	let upcoming: Promise<Puzzle> | null = null;
	let error = $state('');
	let answer = $state<{ uci: string; right: boolean } | null>(null);
	let revision = $state(0);
	let step = $state(-1);
	let spotted = $state(0);
	let seen = $state(0);
	let streak = $state(0);
	let best = $state(readLocal<number>('threats-best', 0));
	let abort = new AbortController();
	onDestroy(() => abort.abort());

	const you = $derived(puzzle ? (puzzle.solver === 'white' ? 'black' : 'white') : 'white');
	const steps = $derived(puzzle && answer ? solutionSteps(puzzle) : []);
	const shownFen = $derived(step >= 0 && steps[step] ? steps[step].fen : (puzzle?.fen ?? ''));
	const lastMove = $derived.by((): [string, string] | undefined => {
		if (step >= 0 && steps[step]) return steps[step].lastMove;
		const m = puzzle?.lastMove;
		return m ? [m.slice(0, 2), m.slice(2, 4)] : undefined;
	});
	const arrows = $derived.by(() => {
		if (!puzzle || !answer || step >= 0) return [];
		const sq = (uci: string) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4) });
		const out: { from: string; to: string; color: 'green' | 'red' }[] = [];
		if (answer.uci && !answer.right) out.push({ ...sq(answer.uci), color: 'red' });
		out.push({
			...sq(answer.right && answer.uci ? answer.uci : puzzle.solution[0]),
			color: 'green'
		});
		return out;
	});

	function prefetch() {
		upcoming = nextPuzzle({ difficulty, signal: abort.signal });
		upcoming.catch(() => {});
	}

	async function load() {
		error = '';
		answer = null;
		step = -1;
		puzzle = null;
		try {
			const next = upcoming ?? nextPuzzle({ difficulty, signal: abort.signal });
			upcoming = null;
			puzzle = await next;
			revision += 1;
		} catch (e) {
			if (!abort.signal.aborted) error = e instanceof Error ? e.message : 'Lichess didn’t answer';
		}
	}
	load();

	function setDifficulty(value: Difficulty) {
		difficulty = value;
		writeLocal('threats-difficulty', value);
		upcoming = null;
		load();
	}

	function play(uci: string) {
		if (!puzzle || answer) return;
		const right = uci !== '' && isFirstMove(puzzle, uci);
		answer = { uci, right };
		seen += 1;
		if (right) {
			spotted += 1;
			streak += 1;
			if (streak > best) {
				best = streak;
				writeLocal('threats-best', best);
			}
		} else streak = 0;
		buzz(right ? 'right' : 'wrong');
		revision += 1;
		prefetch();
	}
</script>

<svelte:head>
	<title>Threat spotter · Skill Issue</title>
</svelte:head>

<main class="page-enter mx-auto flex max-w-5xl flex-col gap-5 px-4 py-6 md:py-8">
	<a href={resolve('/tools')} class="btn self-start btn-sm hover:preset-tonal">
		<ArrowLeft class="size-4" /> Tools
	</a>

	<header class="flex flex-col gap-1">
		<h1 class="flex items-center gap-3 h3">
			<ShieldAlert class="size-7 text-accent-icon" aria-hidden="true" /> Threat spotter
		</h1>
		<p class="max-w-prose text-muted">
			You just played a move that loses something. Find how your opponent punishes it, before they
			do. It’s the check that stops most blunders: what does my move allow?
		</p>
	</header>

	<div class="flex flex-wrap items-center justify-between gap-3">
		<SegmentedControl
			value={difficulty}
			onValueChange={(d) => setDifficulty(d.value as Difficulty)}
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
		<p class="text-sm text-muted tabular-nums" aria-live="polite">
			Spotted {spotted} of {seen} · Streak {streak} · Best {best}
		</p>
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
				class="mx-auto w-full max-w-[max(16rem,calc(100dvh-20rem))] md:max-w-none"
				fen={shownFen}
				orientation={you}
				movable={answer ? undefined : puzzle.solver}
				{lastMove}
				arrows={step >= 0 ? [] : arrows}
				{revision}
				onmove={play}
			/>
			<div class="flex min-w-0 flex-col gap-3">
				<div class="flex flex-col gap-1">
					<p class="text-sm text-muted">
						You’re {you === 'white' ? 'White' : 'Black'} · Lichess puzzle, rated {puzzle.rating}
					</p>
					<h2 class="text-lg font-semibold md:h4">
						You just played {puzzle.lastSan || 'your move'}. How does your opponent punish it?
					</h2>
					{#if !answer}
						<p class="text-sm text-muted">Move their pieces: play the reply you’d fear most.</p>
					{/if}
				</div>

				{#if !answer}
					<button type="button" class="btn self-start preset-tonal" onclick={() => play('')}>
						<Eye class="size-4" /> Show it
					</button>
				{:else}
					<div
						class="flex flex-col gap-2 card p-4 {answer.right
							? 'bg-success-500/15'
							: 'bg-error-500/15'}"
						aria-live="polite"
					>
						<div class="flex items-center justify-between gap-3">
							<p class="flex items-center gap-2 font-semibold">
								{#if answer.right}<Check class="size-5" /> Spotted it{:else}<X class="size-5" />
									{answer.uci ? 'Not that one' : 'Here it is'}{/if}
							</p>
							<button type="button" class="btn shrink-0 preset-accent" onclick={load}>
								Next <ArrowRight class="size-4" />
							</button>
						</div>
						<p>
							Their best reply: <strong class="font-mono">{puzzle.solutionSan[0]}</strong
							>{#if puzzle.solutionSan.length > 1}, and it goes on for {Math.ceil(
									puzzle.solutionSan.length / 2
								)} moves.{/if}
						</p>
					</div>
					{#if steps.length}
						<div class="card preset-filled-surface-100-900 p-4">
							<LineSteps
								start={puzzle.fen}
								moves={steps}
								bind:step
								label="How it goes"
								danger="solver"
							/>
						</div>
					{/if}
				{/if}
			</div>
		</div>
	{/if}
</main>
