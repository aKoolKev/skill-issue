<script lang="ts">
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { SegmentedControl } from '@skeletonlabs/skeleton-svelte';
	import {
		ArrowLeft,
		Check,
		Copy,
		FlipVertical2,
		NotebookPen,
		RotateCcw,
		Undo2,
		Upload
	} from '@lucide/svelte';
	import { Chess } from 'chess.js';
	import Board from '$lib/components/Board.svelte';
	import ClearableTextarea from '$lib/components/ClearableTextarea.svelte';
	import Spinner from '$lib/components/Spinner.svelte';
	import { Engine, type Score } from '$lib/engine';
	import EvalBar from '$lib/components/EvalBar.svelte';
	import { readLocal, writeLocal } from '$lib/storage';
	import EvalToggle from '$lib/components/EvalToggle.svelte';
	import { strength } from '$lib/rematch';
	import { movesText, pgnOf, statusOf } from '$lib/notation';

	// A free board: move for both sides, or play Stockfish at one of three strengths, from the
	// start or a pasted FEN or PGN. The moves, PGN and FEN update as you go ($lib/notation.ts),
	// one tap to copy.
	type Side = 'white' | 'black';
	type Opponent = 'both' | 'engine';
	const LEVELS = {
		easy: { label: 'Easy', rating: 800 },
		club: { label: 'Club', rating: 1500 },
		strong: { label: 'Strong', rating: 2200 }
	} as const;
	type Level = keyof typeof LEVELS;
	const FORMATS = [
		{ value: 'moves', label: 'Moves' },
		{ value: 'pgn', label: 'PGN' },
		{ value: 'fen', label: 'FEN' }
	] as const;
	type Format = (typeof FORMATS)[number]['value'];

	let chess = new Chess();
	let startFen = $state(chess.fen());
	let fen = $state(chess.fen());
	let sans = $state<string[]>([]);
	let lastMove = $state<[string, string] | undefined>();
	let revision = $state(0);
	let orientation = $state<Side>('white');
	let opponent = $state<Opponent>('both');
	let me = $state<Side>('white');
	let level = $state<Level>('club');
	let format = $state<Format>('pgn');
	let thinking = $state(false);
	let copied = $state(false);
	let source = $state('');
	let loadError = $state('');
	let engine: Engine | null = null;
	/** Stockfish's bar beside the board (EvalBar), remembered on this device */
	let showEval = $state(readLocal<boolean>('eval-bar', false));
	let evalWhite = $state<Score | null>(null);
	let evalThinking = $state(false);
	let copiedTimer: ReturnType<typeof setTimeout> | undefined;

	onDestroy(() => {
		engine?.terminate();
		clearTimeout(copiedTimer);
	});

	const turn = $derived<Side>(fen.split(' ')[1] === 'b' ? 'black' : 'white');
	const status = $derived((void fen, statusOf(chess)));
	const over = $derived((void fen, chess.isGameOver()));
	const movable = $derived<Side | undefined>(
		over || thinking ? undefined : opponent === 'both' ? turn : me
	);
	const names = $derived.by(() => {
		const you = page.data.chessUsername ?? 'You';
		const bot = `Stockfish (${LEVELS[level].label})`;
		if (opponent === 'both') return { white: 'White', black: 'Black' };
		return me === 'white' ? { white: you, black: bot } : { white: bot, black: you };
	});
	const output = $derived.by(() => {
		void sans;
		if (format === 'fen') return fen;
		if (format === 'moves') return movesText(startFen, sans) || 'No moves yet.';
		return pgnOf(chess, names);
	});

	/** Redraws everything from `chess` after it changed */
	function sync() {
		fen = chess.fen();
		sans = chess.history();
		const last = chess.history({ verbose: true }).at(-1);
		lastMove = last ? [last.from, last.to] : undefined;
		revision += 1;
	}

	function apply(uci: string) {
		try {
			chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
			return true;
		} catch {
			return false;
		}
	}

	function move(uci: string) {
		if (!apply(uci)) revision += 1;
		sync();
		void reply();
	}

	/** Stockfish's move, when it's playing and it's its turn */
	async function reply() {
		if (opponent !== 'engine' || chess.isGameOver() || turn === me || thinking) return;
		thinking = true;
		if (!engine) engine = new Engine();
		const { options, depth } = strength(LEVELS[level].rating);
		await engine.configure(options);
		const before = chess.fen();
		const { best } = await engine.evaluate(before, { depth, movetime: 800 });
		thinking = false;
		// Ignore a reply to a position that's since changed (undo, new game, settings)
		if (best && chess.fen() === before && opponent === 'engine') {
			apply(best);
			sync();
		}
	}

	function undo() {
		if (thinking) return;
		chess.undo();
		// Against Stockfish, take back its reply too, so it's your move again
		if (opponent === 'engine' && chess.turn() !== me[0]) chess.undo();
		sync();
		void reply();
	}

	function restart(from = startFen) {
		chess = new Chess(from);
		startFen = from;
		thinking = false;
		sync();
		void reply();
	}

	function load() {
		const text = source.trim();
		if (!text) return;
		try {
			const next = new Chess();
			// PGN has tags or numbered moves; anything else is read as a FEN
			if (/^\[|\d+\./.test(text)) next.loadPgn(text);
			else next.load(text);
			const first = new Chess();
			first.loadPgn(next.pgn());
			while (first.undo());
			chess = next;
			startFen = first.fen();
			thinking = false;
			loadError = '';
			source = '';
			sync();
			void reply();
		} catch {
			loadError = 'That isn’t a FEN or PGN I can read. Check it and try again.';
		}
	}

	function setOpponent(value: Opponent) {
		opponent = value;
		void reply();
	}
	function setMe(value: Side) {
		me = value;
		orientation = value;
		void reply();
	}

	async function copy() {
		try {
			await navigator.clipboard.writeText(output);
			copied = true;
			clearTimeout(copiedTimer);
			copiedTimer = setTimeout(() => (copied = false), 1800);
		} catch {
			copied = false;
		}
	}
</script>

<svelte:head>
	<title>Board and notation · Skill Issue</title>
</svelte:head>

{#snippet segments<T extends string>(
	label: string,
	value: T,
	options: readonly { value: T; label: string }[],
	onpick: (value: T) => void
)}
	<SegmentedControl {value} onValueChange={(d) => onpick(d.value as T)}>
		<SegmentedControl.Label class="sr-only">{label}</SegmentedControl.Label>
		<SegmentedControl.Control class="w-full gap-1 p-1">
			<SegmentedControl.Indicator class="preset-accent" />
			{#each options as option (option.value)}
				<SegmentedControl.Item value={option.value} class="btn-sm">
					<SegmentedControl.ItemText class="data-[state=checked]:text-on-accent">
						{option.label}
					</SegmentedControl.ItemText>
					<SegmentedControl.ItemHiddenInput />
				</SegmentedControl.Item>
			{/each}
		</SegmentedControl.Control>
	</SegmentedControl>
{/snippet}

<main class="page-enter mx-auto flex max-w-5xl flex-col gap-5 px-4 py-6 md:py-8">
	<a href={resolve('/tools')} class="btn self-start btn-sm hover:preset-tonal">
		<ArrowLeft class="size-4" /> Tools
	</a>

	<div class="grid gap-5 md:grid-cols-[minmax(0,28rem)_1fr] md:items-start">
		<div class="flex flex-col gap-3">
			<div class="flex items-stretch gap-2">
				{#if showEval}
					<EvalBar {fen} {orientation} bind:white={evalWhite} bind:thinking={evalThinking} />
				{/if}
				<div class="min-w-0 flex-1">
					<Board
						{fen}
						{orientation}
						{movable}
						{lastMove}
						{revision}
						onmove={move}
						class="overflow-hidden rounded-container"
					/>
				</div>
			</div>
			<div class="flex flex-wrap items-center justify-between gap-2">
				<p class="flex items-center gap-2 text-sm font-medium" aria-live="polite">
					{#if thinking}<Spinner class="size-4" /> Stockfish is thinking…{:else}{status}{/if}
				</p>
				<div class="flex gap-1">
					<button
						type="button"
						class="btn-icon preset-tonal"
						aria-label="Take back"
						title="Take back"
						disabled={!sans.length || thinking}
						onclick={undo}><Undo2 class="size-4" /></button
					>
					<button
						type="button"
						class="btn-icon preset-tonal"
						aria-label="Flip the board"
						title="Flip the board"
						onclick={() => (orientation = orientation === 'white' ? 'black' : 'white')}
						><FlipVertical2 class="size-4" /></button
					>
					<button
						type="button"
						class="btn preset-tonal btn-sm"
						onclick={() => restart(new Chess().fen())}
					>
						<RotateCcw class="size-4" /> New game
					</button>
				</div>
			</div>
			<EvalToggle
				bind:on={showEval}
				white={evalWhite}
				thinking={evalThinking}
				onchange={(on) => writeLocal('eval-bar', on)}
			/>
		</div>

		<div class="flex flex-col gap-4">
			<h1 class="flex items-center gap-3 h3">
				<NotebookPen class="size-7 text-accent-icon" aria-hidden="true" /> Board and notation
			</h1>

			<section
				class="flex flex-col gap-3 card preset-filled-surface-100-900 p-4"
				aria-label="Copy the game"
			>
				{@render segments('Format', format, FORMATS, (v) => (format = v))}
				<pre
					class="max-h-56 overflow-auto rounded-base preset-filled-surface-50-950 p-3 font-mono text-sm break-words whitespace-pre-wrap select-all"
					data-testid="notation">{output}</pre>
				<button type="button" class="btn self-start preset-accent" onclick={copy}>
					{#if copied}<Check class="size-4" /> Copied{:else}<Copy class="size-4" /> Copy {FORMATS.find(
							(f) => f.value === format
						)?.label}{/if}
				</button>
			</section>

			<section
				class="flex flex-col gap-3 card preset-filled-surface-100-900 p-4"
				aria-label="Opponent"
			>
				<h2 class="text-base font-semibold">Who moves the other side</h2>
				{@render segments(
					'Opponent',
					opponent,
					[
						{ value: 'both', label: 'I play both' },
						{ value: 'engine', label: 'Stockfish' }
					],
					setOpponent
				)}
				{#if opponent === 'engine'}
					{@render segments(
						'Your side',
						me,
						[
							{ value: 'white', label: 'I’m White' },
							{ value: 'black', label: 'I’m Black' }
						],
						setMe
					)}
					{@render segments(
						'Strength',
						level,
						Object.entries(LEVELS).map(([value, l]) => ({ value: value as Level, label: l.label })),
						(v) => (level = v)
					)}
					<p class="text-xs text-muted">
						About {LEVELS[level].rating} rated. Changing it takes effect on its next move.
					</p>
				{/if}
			</section>

			<section
				class="flex flex-col gap-2 card preset-filled-surface-100-900 p-4"
				aria-label="Start from a position"
			>
				<label for="board-source" class="text-base font-semibold">Start from a FEN or PGN</label>
				<ClearableTextarea
					id="board-source"
					clearLabel="Clear the FEN or PGN"
					placeholder="Paste a FEN, or a game’s PGN"
					rows={2}
					spellcheck="false"
					class="font-mono text-sm"
					bind:value={source}
					oninput={() => (loadError = '')}
				/>
				{#if loadError}<p class="text-sm text-tint-error" role="alert">{loadError}</p>{/if}
				<button
					type="button"
					class="btn self-start preset-tonal"
					disabled={!source.trim()}
					onclick={load}><Upload class="size-4" /> Load</button
				>
			</section>
		</div>
	</div>
</main>
