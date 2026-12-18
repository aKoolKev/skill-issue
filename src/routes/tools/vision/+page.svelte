<script lang="ts">
	import { onDestroy } from 'svelte';
	import { resolve } from '$app/paths';
	import { Progress, SegmentedControl } from '@skeletonlabs/skeleton-svelte';
	import { ArrowLeft, Crosshair, Play, RotateCcw, Trophy } from '@lucide/svelte';
	import Board from '$lib/components/Board.svelte';
	import { load, readLocal, save, writeLocal } from '$lib/storage';
	import VisionProgress from '$lib/components/VisionProgress.svelte';
	import {
		addRound,
		isVisionLog,
		VISION_LOG,
		WEAK_MIN,
		weakSet,
		type VisionAttempt,
		type VisionLog
	} from '$lib/visionStats';
	import { useFocus } from '$lib/focus.svelte';
	import { buzz } from '$lib/haptics';
	import { pop } from '$lib/motion';
	import { bestKey, choicesFor, randomSquare, ROUND_SECONDS, type VisionMode } from '$lib/vision';

	// Board vision ($lib/vision.ts): a round of ROUND_SECONDS on an empty board with no
	// coordinates. "Find": a square is named, tap it. "Name": a square lights up, pick its name.
	// A right answer scores a point; a wrong one shows where it really was.
	const EMPTY = '8/8/8/8/8/8/8/8 w - - 0 1';
	const MODES: { value: VisionMode; label: string }[] = [
		{ value: 'find', label: 'Find the square' },
		{ value: 'name', label: 'Name the square' }
	];
	const SIDES = [
		{ value: 'white', label: 'From White’s side' },
		{ value: 'black', label: 'From Black’s side' }
	] as const;

	let mode = $state<VisionMode>(readLocal<VisionMode>('vision-mode', 'find'));
	let side = $state<'white' | 'black'>(readLocal<'white' | 'black'>('vision-side', 'white'));
	let phase = $state<'ready' | 'play' | 'done'>('ready');
	let target = $state(randomSquare());
	let choices = $state<string[]>([]);
	let score = $state(0);
	let misses = $state(0);
	let left = $state(ROUND_SECONDS);
	/** The last answer, shown as circles on the board: green where it was, red where you tapped */
	let shown = $state<{ right: string; wrong?: string } | null>(null);
	// The saved best for this drill and side; raised in place when a round beats it
	let best = $derived(readLocal<number>(bestKey(mode, side), 0));
	let newBest = $state(false);
	let timer: ReturnType<typeof setInterval> | undefined;
	// Every answer and round, kept on this device for the Progress section ($lib/visionStats.ts)
	let log = $state<VisionLog>({ attempts: [], rounds: [] });
	let roundAttempts: VisionAttempt[] = [];
	let askedAt = 0;
	load<VisionLog>(VISION_LOG).then((saved) => {
		if (isVisionLog(saved)) log = saved;
	});

	useFocus(() => phase === 'play');
	onDestroy(() => clearInterval(timer));

	const arrows = $derived.by(() => {
		const out: { from: string; to: string; color: 'green' | 'red' | 'blue' }[] = [];
		if (phase === 'play' && mode === 'name') out.push({ from: target, to: target, color: 'blue' });
		if (shown) {
			out.push({ from: shown.right, to: shown.right, color: 'green' });
			if (shown.wrong) out.push({ from: shown.wrong, to: shown.wrong, color: 'red' });
		}
		return out;
	});

	function pickMode(value: VisionMode) {
		mode = value;
		writeLocal('vision-mode', value);
	}
	function pickSide(value: 'white' | 'black') {
		side = value;
		writeLocal('vision-side', value);
	}

	// ── Weak spots: drill only the squares you miss most ($lib/visionStats.ts weakSet) ──
	const SETS = [
		{ value: 'all', label: 'All squares' },
		{ value: 'weak', label: 'My weak spots' }
	] as const;
	let squareSet = $state<'all' | 'weak'>(readLocal<'all' | 'weak'>('vision-set', 'all'));
	const weak = $derived(weakSet(log, { mode, side }));
	const weakReady = $derived(weak.length >= WEAK_MIN);
	/** The set this round actually uses: weak spots only once there are enough of them */
	const useWeak = $derived(squareSet === 'weak' && weakReady);
	/** Fixed when a round starts, so getting a square right mid-round doesn't reshuffle it */
	let roundSquares: string[] = [];
	function pickSet(value: 'all' | 'weak') {
		squareSet = value;
		writeLocal('vision-set', value);
	}

	function nextSquare() {
		const pool = roundSquares.filter((s) => s !== target);
		target = pool.length
			? pool[Math.floor(Math.random() * pool.length)]
			: randomSquare(Math.random, target);
		choices = choicesFor(target);
		askedAt = performance.now();
	}

	function start() {
		score = 0;
		misses = 0;
		shown = null;
		newBest = false;
		left = ROUND_SECONDS;
		roundAttempts = [];
		roundSquares = useWeak ? [...weak] : [];
		nextSquare();
		phase = 'play';
		clearInterval(timer);
		timer = setInterval(() => {
			left -= 1;
			if (left <= 0) finish();
		}, 1000);
	}

	function finish() {
		clearInterval(timer);
		phase = 'done';
		if (roundAttempts.length) {
			const round = { at: Date.now(), mode, side, score, misses, weak: useWeak || undefined };
			log = addRound(log, round, roundAttempts);
			save(VISION_LOG, $state.snapshot(log));
		}
		// A weak-spots round is easier to score less on, so it doesn't count for your best
		if (!useWeak && score > best) {
			best = score;
			newBest = true;
			writeLocal(bestKey(mode, side), score);
		}
	}

	function answer(square: string) {
		if (phase !== 'play') return;
		buzz(square === target ? 'right' : 'wrong');
		roundAttempts.push({
			at: Date.now(),
			mode,
			side,
			target,
			answer: square,
			ms: Math.round(performance.now() - askedAt)
		});
		if (square === target) {
			score += 1;
			shown = { right: square };
		} else {
			misses += 1;
			shown = { right: target, wrong: square };
		}
		nextSquare();
	}
</script>

<svelte:head>
	<title>Board vision · Skill Issue</title>
</svelte:head>

{#snippet edge(color: 'white' | 'black')}
	<p
		class="flex items-center justify-center gap-1.5 text-sm {color === side
			? 'font-semibold'
			: 'text-muted'}"
	>
		<span class="cg-wrap edge-king size-5" aria-hidden="true"
			><piece class="king {color}"></piece></span
		>
		{color === 'white' ? 'White' : 'Black'}’s side{color === side ? ' (you)' : ''}
	</p>
{/snippet}

<main class="page-enter mx-auto flex max-w-5xl flex-col gap-5 px-4 py-6 md:py-8">
	<a
		href={resolve('/tools')}
		class="btn self-start btn-sm hover:preset-tonal {phase === 'play' ? 'hidden md:flex' : ''}"
	>
		<ArrowLeft class="size-4" /> Tools
	</a>

	<!-- The board only while a round is on; before and after, the setup and your progress -->
	{#if phase === 'play'}
		<div class="mx-auto flex w-full max-w-md flex-col gap-3">
			<div class="flex items-center justify-between gap-3">
				{#if mode === 'find'}
					<p class="h2 tabular-nums" aria-live="polite">
						<span class="sr-only">Tap </span>{target}
					</p>
				{:else}
					<p class="text-lg font-semibold">Which square is circled?</p>
				{/if}
				<p class="text-right text-sm text-muted tabular-nums">
					<!-- The score pops each time it goes up -->
					{#key score}
						<span class="inline-block text-2xl font-bold text-accent" in:pop>{score}</span>
					{/key}
					{#if misses}<span class="block">{misses} missed</span>{/if}
				</p>
			</div>
			<Progress value={left} max={ROUND_SECONDS} class="w-full">
				<Progress.Label class="sr-only">{left} seconds left</Progress.Label>
				<Progress.Track class="h-2">
					<Progress.Range class="bg-primary-500 transition-[width] duration-1000 ease-linear" />
				</Progress.Track>
			</Progress>
			<!-- Which side is which: with no coordinates, nothing else on the board says -->
			{@render edge(side === 'white' ? 'black' : 'white')}
			<Board
				fen={EMPTY}
				orientation={side}
				coordinates={false}
				{arrows}
				onselect={mode === 'find' ? answer : undefined}
				class="overflow-hidden rounded-container"
			/>
			{@render edge(side)}
			{#if mode === 'name'}
				<div class="grid grid-cols-4 gap-2">
					{#each choices as choice (choice)}
						<button
							type="button"
							class="btn preset-tonal text-lg font-semibold"
							onclick={() => answer(choice)}>{choice}</button
						>
					{/each}
				</div>
			{/if}
		</div>
	{:else}
		<div class="flex w-full flex-col gap-4 card preset-filled-surface-100-900 p-5">
			{#if phase === 'done'}
				<p class="flex items-center gap-2 h3">
					{#if newBest}<Trophy class="size-7 text-accent-icon" aria-hidden="true" /> New best!{:else}Time’s
						up{/if}
				</p>
				<p>
					<span class="text-3xl font-bold text-accent tabular-nums">{score}</span>
					<span class="text-muted">
						right{misses ? `, ${misses} missed` : ''}. Best: {best}.
					</span>
				</p>
			{:else}
				<h1 class="flex items-center gap-3 h3">
					<Crosshair class="size-7 text-accent-icon" aria-hidden="true" /> Board vision
				</h1>
				<p class="text-muted">
					{ROUND_SECONDS} seconds, no coordinates on the board. Score as many squares as you can.
				</p>
			{/if}

			<div class="grid gap-3 md:grid-cols-2">
				<SegmentedControl value={mode} onValueChange={(d) => pickMode(d.value as VisionMode)}>
					<SegmentedControl.Label class="sr-only">Drill</SegmentedControl.Label>
					<SegmentedControl.Control class="w-full gap-1 p-1">
						<SegmentedControl.Indicator class="preset-accent" />
						{#each MODES as option (option.value)}
							<SegmentedControl.Item value={option.value} class="btn-sm">
								<SegmentedControl.ItemText class="data-[state=checked]:text-on-accent">
									{option.label}
								</SegmentedControl.ItemText>
								<SegmentedControl.ItemHiddenInput />
							</SegmentedControl.Item>
						{/each}
					</SegmentedControl.Control>
				</SegmentedControl>
				<SegmentedControl
					value={side}
					onValueChange={(d) => pickSide(d.value as 'white' | 'black')}
				>
					<SegmentedControl.Label class="sr-only">Board side</SegmentedControl.Label>
					<SegmentedControl.Control class="w-full gap-1 p-1">
						<SegmentedControl.Indicator class="preset-accent" />
						{#each SIDES as option (option.value)}
							<SegmentedControl.Item value={option.value} class="btn-sm">
								<SegmentedControl.ItemText class="data-[state=checked]:text-on-accent">
									{option.label}
								</SegmentedControl.ItemText>
								<SegmentedControl.ItemHiddenInput />
							</SegmentedControl.Item>
						{/each}
					</SegmentedControl.Control>
				</SegmentedControl>
			</div>

			<SegmentedControl value={squareSet} onValueChange={(d) => pickSet(d.value as 'all' | 'weak')}>
				<SegmentedControl.Label class="sr-only">Squares</SegmentedControl.Label>
				<SegmentedControl.Control class="w-full gap-1 p-1 md:w-1/2">
					<SegmentedControl.Indicator class="preset-accent" />
					{#each SETS as option (option.value)}
						<SegmentedControl.Item value={option.value} class="btn-sm">
							<SegmentedControl.ItemText class="data-[state=checked]:text-on-accent">
								{option.label}{option.value === 'weak' && weakReady ? ` (${weak.length})` : ''}
							</SegmentedControl.ItemText>
							<SegmentedControl.ItemHiddenInput />
						</SegmentedControl.Item>
					{/each}
				</SegmentedControl.Control>
			</SegmentedControl>
			{#if squareSet === 'weak'}
				<p class="flex flex-wrap items-center gap-1.5 text-sm">
					{#if weakReady}
						Only the squares you miss most:
						{#each weak as square (square)}<span class="chip preset-tonal font-mono text-xs"
								>{square}</span
							>{/each}
						<span class="text-muted">These rounds don’t count toward your best.</span>
					{:else}
						<span class="text-muted">
							Not enough misses yet to know your weak spots in this drill. Play a few rounds of all
							squares first; this round uses all of them.
						</span>
					{/if}
				</p>
			{/if}

			<p class="text-sm text-muted">
				{mode === 'find'
					? 'A square is named: tap it on the board.'
					: 'A square is circled: pick its name.'}
				{#if best}Your best here: {best}.{/if}
			</p>
			<button type="button" class="btn self-start preset-accent btn-lg" onclick={start}>
				{#if phase === 'done'}<RotateCcw class="size-5" /> Go again{:else}<Play class="size-5" /> Start{/if}
			</button>
		</div>
		<VisionProgress {log} {side} />
	{/if}
</main>

<style>
	/* A king from the board's own piece set beside each side's name */
	.edge-king :global(piece) {
		position: static;
		display: block;
		width: 100%;
		height: 100%;
	}
</style>
