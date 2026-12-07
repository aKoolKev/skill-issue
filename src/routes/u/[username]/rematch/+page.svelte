<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { onDestroy } from 'svelte';
	import { Chess } from 'chess.js';
	import { Progress } from '@skeletonlabs/skeleton-svelte';
	import {
		ArrowLeft,
		Flag,
		History,
		LoaderCircle,
		RotateCcw,
		Swords,
		Trophy
	} from '@lucide/svelte';
	import { player } from '$lib/player.svelte';
	import { Engine, winChance } from '$lib/engine';
	import { shortDate } from '$lib/games';
	import {
		beatPastYou,
		chanceFor,
		isDecided,
		pastPosition,
		PLIES,
		moveText,
		rematches,
		strength,
		weekScore,
		type Rematch,
		type RematchResult
	} from '$lib/rematch';
	import { POINTS } from '$lib/xp';
	import Board from '$lib/components/Board.svelte';
	import { useFocus } from '$lib/focus.svelte';

	// Rematch Past You ($lib/rematch.ts): a lost game, from the position before your first big
	// blunder, against Stockfish set near that opponent's rating. 10 of your moves (or until it's
	// decided), then a full-strength engine compares you with Past You at the same point.
	const username = $derived(page.params.username ?? '');
	const list = $derived(rematches(player.cards, player.games).slice(0, 12));
	const score = $derived(weekScore(player.rematches));
	const pct = (chance: number) => `${Math.round(chance * 100)}%`;

	let phase = $state<'pick' | 'play' | 'judging' | 'result'>('pick');
	let current = $state<Rematch | null>(null);
	let fen = $state('');
	let sans = $state<string[]>([]);
	let lastMove = $state<[string, string] | undefined>();
	let thinking = $state(false);
	let mine = $state(0.5);
	let revision = $state(0);
	let result = $state<RematchResult | null>(null);
	let pastMoves = $state<string[]>([]);

	let chess = new Chess();
	let bot: Engine | null = null;
	let judge: Engine | null = null;
	let botDepth = 8;

	useFocus(() => phase === 'play' || phase === 'judging');
	onDestroy(stopEngines);

	function stopEngines() {
		bot?.terminate();
		judge?.terminate();
		bot = judge = null;
	}

	function start(rematch: Rematch) {
		stopEngines();
		current = rematch;
		chess = new Chess(rematch.card.fen);
		fen = chess.fen();
		sans = [];
		lastMove = undefined;
		mine = rematch.card.before;
		result = null;
		thinking = false;
		bot = new Engine();
		judge = new Engine();
		const level = strength(rematch.game.opponent.rating);
		botDepth = level.depth;
		void bot.configure(level.options);
		phase = 'play';
		scrollTo({ top: 0 });
	}

	/** Plays a move (UCI) on the board; false if it isn't legal */
	function play(uci: string) {
		try {
			const move = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
			sans = [...sans, move.san];
			fen = chess.fen();
			lastMove = [move.from, move.to];
			return true;
		} catch {
			return false;
		}
	}

	const over = () => chess.isGameOver() || sans.length >= PLIES;

	async function move(uci: string) {
		if (thinking || phase !== 'play' || !current || !bot || !judge) return;
		if (!play(uci)) {
			revision += 1;
			return;
		}
		if (over()) return finish();
		thinking = true;
		const reply = await bot.evaluate(fen, { depth: botDepth, movetime: 800 });
		if (phase !== 'play' || !reply.best) return finish();
		play(reply.best);
		const now = await judge.evaluate(fen, { depth: 12, movetime: 500 });
		if (phase !== 'play') return;
		mine = chanceFor(current.card.color, fen, winChance(now.score));
		thinking = false;
		if (over() || isDecided(mine)) finish();
	}

	/** Winning chances for the player in a position: the result if it's over, else the engine's */
	async function chances(position: string) {
		if (!current || !judge) return 0.5;
		const board = new Chess(position);
		const color = current.card.color;
		if (board.isCheckmate()) return (board.turn() === 'w') === (color === 'white') ? 0 : 1;
		if (board.isDraw()) return 0.5;
		const evaluation = await judge.evaluate(position, { depth: 14, movetime: 1200 });
		return chanceFor(color, position, winChance(evaluation.score));
	}

	async function finish() {
		if (!current || phase === 'judging' || phase === 'result') return;
		phase = 'judging';
		thinking = false;
		const { game, card } = current;
		const end = await chances(fen);
		const past = pastPosition(game, card, sans.length);
		pastMoves = past.moves;
		// The real game was over by then, and it was a loss
		const then = past.fen ? await chances(past.fen) : 0;
		result = {
			gameId: game.id,
			at: Date.now(),
			won: beatPastYou(end, then),
			mine: end,
			past: then
		};
		player.recordRematch(result);
		stopEngines();
		phase = 'result';
	}
</script>

<svelte:head>
	<title>Rematch Past You · Skill Issue</title>
</svelte:head>

{#snippet moveList(moves: string[], from: number)}
	<p class="font-mono text-sm leading-relaxed">
		{moves.length ? moveText(moves, from) : 'No moves'}
	</p>
{/snippet}

<section class="flex flex-col gap-5">
	{#if phase === 'pick'}
		<header class="flex flex-col gap-2">
			<h1 class="flex items-center gap-2 h3">
				<History class="size-6 text-accent-icon" aria-hidden="true" /> Rematch Past You
			</h1>
			<p class="max-w-prose text-muted">
				Back into a game you lost, from just before your first big blunder. Play 10 moves against an
				engine set near that opponent’s rating, then see if you did better than you did then. Beat
				Past You for +{POINTS.rematch} XP.
			</p>
		</header>

		<div class="flex items-center gap-4 card preset-filled-surface-100-900 p-4">
			<Trophy class="size-6 shrink-0 text-accent-icon" aria-hidden="true" />
			<div class="flex flex-col">
				<span class="text-lg font-semibold tabular-nums">
					You {score.you} – Past You {score.past}
				</span>
				<span class="text-sm text-muted">This week</span>
			</div>
		</div>

		{#if list.length}
			<ul class="flex flex-col gap-2">
				{#each list as rematch (rematch.game.id)}
					{@const { game, card } = rematch}
					<li
						class="flex flex-wrap items-center justify-between gap-3 card border border-surface-200-800 p-4"
					>
						<div class="flex min-w-0 flex-col gap-0.5">
							<span class="font-medium break-words">
								vs {game.opponent.username}
								<span class="text-sm font-normal text-muted">({game.opponent.rating})</span>
							</span>
							<span class="text-sm text-muted">
								{shortDate(game.endTime)} · {game.timeClass} · move {card.moveNumber}: {pct(
									card.before
								)}
								→ {pct(card.after)}
							</span>
						</div>
						<button
							type="button"
							class="btn preset-accent"
							onclick={() => start(rematch)}
						>
							<Swords class="size-4" aria-hidden="true" /> Rematch
						</button>
					</li>
				{/each}
			</ul>
		{:else}
			<div class="flex flex-col items-start gap-3 card preset-filled-surface-100-900 p-5">
				<p>No lost games with blunders found yet. Check some games for blunders first.</p>
				<a href={resolve('/u/[username]/blunders', { username })} class="btn preset-tonal">
					<ArrowLeft class="size-4" /> Blunders
				</a>
			</div>
		{/if}
	{:else if current}
		{@const { game, card } = current}
		{#if phase === 'result' && result}
			<div class="flex flex-col gap-4 card preset-filled-surface-100-900 p-5">
				<div class="flex items-center gap-3">
					<span
						class="flex size-12 shrink-0 items-center justify-center rounded-full {result.won
							? 'preset-accent'
							: 'preset-tonal'}"
					>
						{#if result.won}<Trophy class="size-6" aria-hidden="true" />{:else}<History
								class="size-6"
								aria-hidden="true"
							/>{/if}
					</span>
					<div class="flex flex-col">
						<h1 class="h4">{result.won ? 'You beat Past You!' : 'Past You wins this one'}</h1>
						<p class="text-sm text-muted">
							{result.won
								? `+${POINTS.rematch} XP. `
								: 'Not clearly better than the real game. '}Score this week: You {score.you} – Past You
							{score.past}
						</p>
					</div>
				</div>
				<div class="grid gap-4 sm:grid-cols-2">
					<div class="flex flex-col gap-1.5">
						<h2 class="flex items-baseline justify-between gap-2 text-sm font-semibold">
							This time <span class="text-muted tabular-nums">{pct(result.mine)}</span>
						</h2>
						{@render moveList(sans, card.ply)}
					</div>
					<div class="flex flex-col gap-1.5">
						<h2 class="flex items-baseline justify-between gap-2 text-sm font-semibold">
							Then <span class="text-muted tabular-nums">{pct(result.past)}</span>
						</h2>
						{@render moveList(pastMoves, card.ply)}
					</div>
				</div>
				<div class="flex flex-wrap gap-2">
					<button
						type="button"
						class="btn preset-accent"
						onclick={() => start(current!)}
					>
						<RotateCcw class="size-4" aria-hidden="true" /> Rematch again
					</button>
					<button type="button" class="btn preset-tonal" onclick={() => (phase = 'pick')}>
						<ArrowLeft class="size-4" aria-hidden="true" /> Pick another game
					</button>
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- chess.com or Lichess, not this app -->
					<a href={game.id} target="_blank" rel="noreferrer" class="btn hover:preset-tonal">
						Open the real game
					</a>
				</div>
			</div>
		{/if}
		<div class="flex flex-col gap-2">
			<div class="flex items-baseline justify-between gap-2 text-sm">
				<span class="min-w-0 truncate font-medium">
					vs {game.opponent.username} ({game.opponent.rating})
				</span>
				<span class="shrink-0 text-muted tabular-nums">
					Move {Math.min(Math.ceil(sans.length / 2) + (phase === 'play' ? 1 : 0), PLIES / 2)} of {PLIES /
						2}
				</span>
			</div>
			<Progress value={Math.round(mine * 100)} max={100}>
				<div class="flex items-baseline justify-between gap-2 text-xs text-muted">
					<Progress.Label>Your winning chances</Progress.Label>
					<span class="tabular-nums">{pct(mine)}</span>
				</div>
				<Progress.Track class="h-2">
					<Progress.Range class="bg-primary-500 transition-[width] duration-500" />
				</Progress.Track>
			</Progress>
		</div>

		<!-- data-fen: the position, for tests -->
		<div class="mx-auto w-full max-w-[max(16rem,calc(100dvh-19rem))] md:max-w-xl" data-fen={fen}>
			<Board
				{fen}
				orientation={card.color}
				movable={phase === 'play' && !thinking ? card.color : undefined}
				{lastMove}
				{revision}
				onmove={move}
			/>
		</div>

		{#if phase === 'play'}
			<div class="flex flex-wrap items-center justify-between gap-3">
				<p class="flex items-center gap-2 text-sm text-muted">
					{#if thinking}
						<LoaderCircle class="size-4 animate-spin" aria-hidden="true" />
						{game.opponent.username} is thinking…
					{:else if sans.length === 0}
						Past You played {card.played} here. Find better.
					{:else}
						Your move.
					{/if}
				</p>
				<button type="button" class="btn preset-tonal btn-sm" onclick={finish} disabled={thinking}>
					<Flag class="size-4" aria-hidden="true" /> Stop and compare
				</button>
			</div>
		{:else if phase === 'judging'}
			<p class="flex items-center gap-2 text-muted">
				<LoaderCircle class="size-4 animate-spin" aria-hidden="true" /> Comparing with Past You…
			</p>
		{/if}
	{/if}
</section>
