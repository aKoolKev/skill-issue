<script lang="ts">
	// A Stockfish eval bar beside a board: White's share fills from White's side of the board
	// ($lib/evalBar.ts). Its own engine, made on first use and closed when the bar goes. Waits a
	// moment after the position changes, so stepping through moves doesn't queue a search each.
	import { onDestroy } from 'svelte';
	import { Chess } from 'chess.js';
	import { Engine, type Score } from '$lib/engine';
	import { evalLabel, evalWords, forWhite, whiteShare } from '$lib/evalBar';

	let {
		fen,
		orientation = 'white',
		white = $bindable(null),
		thinking = $bindable(false),
		class: className = ''
	}: {
		fen: string;
		orientation?: 'white' | 'black';
		/** The latest score from White's side, for a label next to the board */
		white?: Score | null;
		thinking?: boolean;
		class?: string;
	} = $props();

	let engine: Engine | null = null;
	let asked = 0;
	let timer: ReturnType<typeof setTimeout> | undefined;
	onDestroy(() => {
		clearTimeout(timer);
		engine?.terminate();
	});

	/** Set when the game is over on the board: no engine needed */
	let ended = $state<'checkmate' | 'draw' | null>(null);

	/** Game over needs no engine: mate is all one colour, a draw sits level */
	function finished(position: string): { white: Score; ended: 'checkmate' | 'draw' } | null {
		try {
			const chess = new Chess(position);
			// The side to move is mated: the bar is all the other colour's
			if (chess.isCheckmate())
				return { white: { mate: chess.turn() === 'w' ? -1 : 1 }, ended: 'checkmate' };
			if (chess.isDraw() || chess.isStalemate()) return { white: { cp: 0 }, ended: 'draw' };
		} catch {
			return { white: { cp: 0 }, ended: 'draw' };
		}
		return null;
	}

	$effect(() => {
		const position = fen;
		const id = ++asked;
		clearTimeout(timer);
		const over = finished(position);
		ended = over?.ended ?? null;
		if (over) {
			white = over.white;
			thinking = false;
			return;
		}
		thinking = true;
		timer = setTimeout(async () => {
			engine ??= new Engine();
			const { score } = await engine.evaluate(position, { depth: 18, movetime: 700 });
			if (id !== asked) return;
			white = forWhite(score, position);
			thinking = false;
		}, 250);
	});

	const share = $derived(white ? whiteShare(white) : 0.5);
	// White's part grows from White's side: the bottom when White is at the bottom
	const fromBottom = $derived(orientation === 'white');
	const label = $derived(
		ended === 'checkmate' ? 'Checkmate' : ended === 'draw' ? 'Draw' : white ? evalLabel(white) : ''
	);
</script>

<div
	class="relative w-3.5 shrink-0 overflow-hidden rounded-base bg-surface-900 ring-1 ring-surface-500/40 sm:w-4 {className}"
	role="meter"
	aria-valuemin={0}
	aria-valuemax={100}
	aria-valuenow={Math.round(share * 100)}
	aria-valuetext={ended ? label : white ? evalWords(white) : 'Working it out'}
	aria-label="Evaluation"
	title={label}
>
	<div
		class="absolute inset-x-0 bg-surface-50 transition-[height] duration-500 ease-out {fromBottom
			? 'bottom-0'
			: 'top-0'}"
		style="height: {share * 100}%"
	></div>
	<!-- The level line -->
	<div class="absolute inset-x-0 top-1/2 h-px bg-surface-500/60" aria-hidden="true"></div>
</div>
