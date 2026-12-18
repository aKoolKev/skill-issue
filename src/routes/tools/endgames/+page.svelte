<script lang="ts">
	import { onDestroy } from 'svelte';
	import { resolve } from '$app/paths';
	import { Chess } from 'chess.js';
	import {
		ArrowLeft,
		BookOpen,
		Check,
		ChevronRight,
		Crown,
		Lightbulb,
		RotateCcw,
		Undo2,
		X
	} from '@lucide/svelte';
	import Board from '$lib/components/Board.svelte';
	import Spinner from '$lib/components/Spinner.svelte';
	import { Engine, type Score } from '$lib/engine';
	import { readLocal, writeLocal } from '$lib/storage';
	import { buzz } from '$lib/haptics';
	import { ENDGAMES, GOALS, HOLD_MOVES, type Endgame } from '$lib/data/endgames';
	import { judge, type Outcome } from '$lib/endgames';

	// Endgame trainer ($lib/data/endgames.ts, judged by $lib/endgames.ts): the endgames every
	// player should know, played against full-strength Stockfish until you mate, queen with the win
	// kept, or hold the draw. Finished ones get a tick (kept in this browser).
	const GROUPS = [...new Set(ENDGAMES.map((e) => e.group))];
	let done = $state<string[]>(readLocal<string[]>('endgames-done', []));

	let current = $state<Endgame | null>(null);
	let fen = $state('');
	let lastMove = $state<[string, string] | undefined>();
	let arrows = $state<{ from: string; to: string; color: 'red' | 'green' }[]>([]);
	let thinking = $state(false);
	let outcome = $state<Outcome>(null);
	let why = $state('');
	let yourMoves = $state(0);
	let showHint = $state(false);
	let revision = $state(0);
	let chess = new Chess();
	/** Positions before each of your moves, for Take back */
	let history = $state.raw<{ fen: string; yourMoves: number }[]>([]);
	let engine: Engine | null = null;
	/** Bumped on every restart, so a reply to an old game is ignored */
	let game = 0;

	onDestroy(() => engine?.terminate());

	const you = $derived(
		current ? (new Chess(current.fen).turn() === 'w' ? 'white' : 'black') : 'white'
	);
	const flip = (s: Score): Score =>
		s.mate !== undefined ? { mate: -s.mate } : { cp: -(s.cp ?? 0) };

	function open(endgame: Endgame) {
		current = endgame;
		showHint = false;
		restart();
		scrollTo({ top: 0 });
	}
	function restart() {
		if (!current) return;
		engine?.terminate();
		engine = new Engine();
		game += 1;
		chess = new Chess(current.fen);
		history = [];
		set(0);
		lastMove = undefined;
		arrows = [];
	}
	function set(moves: number) {
		fen = chess.fen();
		yourMoves = moves;
		outcome = null;
		why = '';
		thinking = false;
		revision += 1;
	}
	function takeBack() {
		const before = history.at(-1);
		if (!before) return;
		history = history.slice(0, -1);
		game += 1;
		chess = new Chess(before.fen);
		set(before.yourMoves);
		lastMove = undefined;
		arrows = [];
	}
	function back() {
		engine?.terminate();
		engine = null;
		game += 1;
		current = null;
	}

	function finish(result: Outcome, reason: string) {
		outcome = result;
		why = reason;
		thinking = false;
		buzz(result === 'success' ? 'win' : 'wrong');
		if (result === 'success' && current && !done.includes(current.id)) {
			done = [...done, current.id];
			writeLocal('endgames-done', done);
		}
	}

	/** Why the game ended, in a sentence */
	function ending(): string {
		if (chess.isCheckmate()) return 'Checkmate.';
		if (chess.isStalemate()) return 'Stalemate: the king had no move left, and it isn’t in check.';
		if (chess.isThreefoldRepetition()) return 'The same position came up three times.';
		if (chess.isInsufficientMaterial()) return 'Not enough material left to mate.';
		return 'Fifty moves without a capture or a pawn move.';
	}

	async function move(uci: string) {
		if (!current || !engine || thinking || outcome) return;
		const goal = current.goal;
		const before = chess.fen();
		let played;
		try {
			played = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] ?? 'q' });
		} catch {
			revision += 1;
			return;
		}
		history = [...history, { fen: before, yourMoves }];
		const moves = yourMoves + 1;
		fen = chess.fen();
		yourMoves = moves;
		lastMove = [played.from, played.to];
		arrows = [];
		if (chess.isGameOver()) {
			const result = judge(goal, {
				checkmate: chess.isCheckmate(),
				draw: chess.isDraw(),
				yourTurn: false,
				score: null,
				promoted: !!played.promotion,
				yourMoves: moves
			});
			return finish(result ?? 'failure', ending());
		}
		thinking = true;
		const id = game;
		const reply = await engine.evaluate(fen, { depth: 22, movetime: 700 });
		if (id !== game) return;
		const score = flip(reply.score);
		const now = judge(goal, {
			checkmate: false,
			draw: false,
			yourTurn: false,
			score,
			promoted: !!played.promotion,
			yourMoves: moves
		});
		if (now === 'success')
			return finish(
				now,
				goal === 'draw'
					? `${HOLD_MOVES} moves and it’s still level: that’s a draw held.`
					: 'You queened and it’s still a clear win.'
			);
		if (now === 'failure') {
			if (reply.best) {
				arrows = [{ from: reply.best.slice(0, 2), to: reply.best.slice(2, 4), color: 'red' }];
			}
			return finish(
				now,
				goal === 'draw'
					? 'That one loses: Stockfish’s reply (the red arrow) gets through. Take it back and try another way.'
					: 'That lets the win slip: Stockfish now holds the draw (its reply is the red arrow). Take it back and try another way.'
			);
		}
		if (!reply.best) return finish('failure', ending());
		const theirs = chess.move({
			from: reply.best.slice(0, 2),
			to: reply.best.slice(2, 4),
			promotion: reply.best[4]
		});
		fen = chess.fen();
		lastMove = [theirs.from, theirs.to];
		revision += 1;
		thinking = false;
		if (chess.isGameOver()) {
			const result = judge(goal, {
				checkmate: chess.isCheckmate(),
				draw: chess.isDraw(),
				yourTurn: true,
				score: null,
				promoted: false,
				yourMoves: moves
			});
			finish(result ?? 'failure', ending());
		}
	}
</script>

<svelte:head>
	<title>{current ? `${current.title} · ` : ''}Endgame trainer · Skill Issue</title>
</svelte:head>

<main class="page-enter mx-auto flex max-w-5xl flex-col gap-5 px-4 py-6 md:py-8">
	{#if !current}
		<a href={resolve('/tools')} class="btn self-start btn-sm hover:preset-tonal">
			<ArrowLeft class="size-4" /> Tools
		</a>
		<header class="flex flex-col gap-1">
			<h1 class="flex items-center gap-3 h3">
				<Crown class="size-7 text-accent-icon" aria-hidden="true" /> Endgame trainer
			</h1>
			<p class="max-w-prose text-muted">
				The endings every player should know, against Stockfish at full strength. Mate, queen with
				the win kept, or hold the draw. It won’t go easy on you, and it shouldn’t.
			</p>
			<p class="text-sm text-muted tabular-nums">{done.length} of {ENDGAMES.length} done</p>
		</header>
		{#each GROUPS as group (group)}
			<section class="flex flex-col gap-2" aria-labelledby="group-{group}">
				<h2 id="group-{group}" class="h6">{group}</h2>
				<ul class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
					{#each ENDGAMES.filter((e) => e.group === group) as endgame (endgame.id)}
						{@const finished = done.includes(endgame.id)}
						<li>
							<button
								type="button"
								class="flex h-full w-full items-center gap-3 card preset-filled-surface-100-900 p-4 text-left transition-colors hover:preset-filled-surface-200-800"
								onclick={() => open(endgame)}
							>
								<span class="flex min-w-0 flex-1 flex-col gap-1">
									<span class="font-semibold">{endgame.title}</span>
									<span class="text-sm text-muted">{GOALS[endgame.goal]}</span>
								</span>
								{#if finished}
									<span class="flex items-center gap-1 text-sm text-tint-success">
										<Check class="size-4" aria-hidden="true" /> Done
									</span>
								{/if}
								<ChevronRight class="size-4 shrink-0 text-muted" aria-hidden="true" />
							</button>
						</li>
					{/each}
				</ul>
			</section>
		{/each}
	{:else}
		<button type="button" class="btn self-start btn-sm hover:preset-tonal" onclick={back}>
			<ArrowLeft class="size-4" /> All endgames
		</button>
		<div class="grid gap-4 md:grid-cols-[minmax(0,28rem)_1fr] md:gap-6">
			<!-- data-fen: the position, for tests -->
			<div
				class="mx-auto w-full max-w-[max(16rem,calc(100dvh-20rem))] md:max-w-none"
				data-fen={fen}
			>
				<Board
					{fen}
					orientation={you}
					movable={thinking || outcome ? undefined : you}
					{lastMove}
					{arrows}
					{revision}
					onmove={move}
				/>
			</div>
			<div class="flex min-w-0 flex-col gap-3">
				<div class="flex flex-col gap-1">
					<p class="text-sm text-muted">{current.group} · {GOALS[current.goal]}</p>
					<h1 class="text-lg font-semibold md:h4">{current.title}</h1>
					<p>{current.task}</p>
				</div>

				{#if outcome}
					<div
						class="flex flex-col gap-2 card p-4 {outcome === 'success'
							? 'bg-success-500/15'
							: 'bg-error-500/15'}"
						aria-live="polite"
					>
						<p class="flex items-center gap-2 font-semibold">
							{#if outcome === 'success'}<Check class="size-5" /> Done!{:else}<X class="size-5" />
								Not this time{/if}
						</p>
						<p class="text-sm">{why}</p>
						<div class="flex flex-wrap gap-2">
							{#if outcome === 'failure' && history.length}
								<button type="button" class="btn preset-accent btn-sm" onclick={takeBack}>
									<Undo2 class="size-4" /> Take it back
								</button>
							{/if}
							<button type="button" class="btn preset-tonal btn-sm" onclick={restart}>
								<RotateCcw class="size-4" /> Start over
							</button>
							{#if outcome === 'success'}
								<button type="button" class="btn btn-sm hover:preset-tonal" onclick={back}>
									Another endgame
								</button>
							{/if}
						</div>
					</div>
				{:else}
					<p class="flex items-center gap-2 text-sm text-muted" aria-live="polite">
						{#if thinking}<Spinner /> Stockfish is thinking…{:else}Your move.{/if}
						{#if current.goal === 'draw'}
							<span class="tabular-nums"
								>Held {Math.min(yourMoves, HOLD_MOVES)} of {HOLD_MOVES} moves</span
							>
						{/if}
					</p>
					<div class="flex flex-wrap gap-2">
						<button
							type="button"
							class="btn preset-tonal btn-sm"
							disabled={thinking || !history.length}
							onclick={takeBack}
						>
							<Undo2 class="size-4" /> Take back
						</button>
						<button type="button" class="btn btn-sm hover:preset-tonal" onclick={restart}>
							<RotateCcw class="size-4" /> Start over
						</button>
					</div>
				{/if}

				<div class="flex flex-col gap-2 card preset-filled-surface-100-900 p-4">
					<button
						type="button"
						class="flex items-center gap-2 self-start text-sm font-semibold"
						aria-expanded={showHint}
						aria-controls="endgame-hint"
						onclick={() => (showHint = !showHint)}
					>
						<Lightbulb class="size-4 text-accent-icon" aria-hidden="true" />
						{showHint ? 'Hide the idea' : 'Show the idea'}
					</button>
					{#if showHint}
						<p id="endgame-hint" class="text-sm">{current.hint}</p>
					{/if}
					{#if current.concept}
						<a
							href={resolve('/library/[id]', { id: current.concept })}
							class="flex items-center gap-1 anchor text-sm"
						>
							<BookOpen class="size-4" aria-hidden="true" /> Read about it in the Library
						</a>
					{/if}
				</div>
			</div>
		</div>
	{/if}
</main>
