<script lang="ts">
	import { onDestroy } from 'svelte';
	import { resolve } from '$app/paths';
	import { Chess } from 'chess.js';
	import { Progress, SegmentedControl } from '@skeletonlabs/skeleton-svelte';
	import { ArrowLeft, ArrowRight, Play, RotateCcw, ScanEye, Trophy } from '@lucide/svelte';
	import Board from '$lib/components/Board.svelte';
	import Spinner from '$lib/components/Spinner.svelte';
	import { readLocal, writeLocal } from '$lib/storage';
	import { buzz } from '$lib/haptics';
	import { Engine, winChance } from '$lib/engine';
	import type { Color } from '$lib/games';
	import {
		MAX_GUESSES,
		OPENINGS,
		POINTS,
		findGame,
		firstGuess,
		openingFor,
		verdict,
		type MasterGame,
		type Verdict
	} from '$lib/guess';

	// Guess the move ($lib/guess.ts): a real master game from one side. Guess each of that side's
	// moves; the same move scores 3, and Stockfish gives 2 or 1 for a different move that's as good
	// or playable. Who played it stays hidden until the end.
	let side = $state<Color>(readLocal<Color>('guess-side', 'white'));
	let openingValue = $state(readLocal<string>('guess-opening', 'any'));
	let best = $state(readLocal<number>('guess-best', 0));

	let game = $state<MasterGame | null>(null);
	let loading = $state(false);
	let error = $state('');
	let ply = $state(0);
	let phase = $state<'guess' | 'judging' | 'reveal' | 'reply' | 'done'>('guess');
	let revision = $state(0);
	interface Guess {
		ply: number;
		yours: string;
		yoursUci: string;
		masters: string;
		verdict: Verdict;
	}
	let guesses = $state<Guess[]>([]);
	let abort = new AbortController();
	let engine: Engine | undefined;
	let replyTimer: ReturnType<typeof setTimeout> | undefined;
	onDestroy(() => {
		abort.abort();
		engine?.terminate();
		clearTimeout(replyTimer);
	});

	// Positions along the game, worked out once per game
	const fens = $derived.by(() => {
		if (!game) return [] as string[];
		const chess = new Chess();
		return [chess.fen(), ...game.moves.map((m) => (chess.move(m.san), chess.fen()))];
	});
	const fen = $derived(fens[ply] ?? '');
	const lastMove = $derived.by((): [string, string] | undefined => {
		const m = game?.moves[ply - 1];
		return m ? [m.uci.slice(0, 2), m.uci.slice(2, 4)] : undefined;
	});
	const last = $derived(guesses.at(-1));
	// After a guess that wasn't the master's move: yours in red on the board beside theirs
	const arrows = $derived(
		phase === 'reveal' && last && last.verdict !== 'same'
			? [
					{
						from: last.yoursUci.slice(0, 2),
						to: last.yoursUci.slice(2, 4),
						color: (last.verdict === 'miss' ? 'red' : 'green') as 'red' | 'green'
					}
				]
			: []
	);
	const score = $derived(guesses.reduce((sum, g) => sum + POINTS[g.verdict], 0));
	const percent = $derived(guesses.length ? Math.round((score / (guesses.length * 3)) * 100) : 0);
	const sameCount = $derived(guesses.filter((g) => g.verdict === 'same').length);
	const turn = (at: number): Color => (at % 2 === 0 ? 'white' : 'black');
	const moveLabel = (at: number) => `${Math.floor(at / 2) + 1}${at % 2 === 0 ? '.' : '…'}`;

	async function start() {
		writeLocal('guess-side', side);
		writeLocal('guess-opening', openingValue);
		loading = true;
		error = '';
		const opening = openingFor(openingValue);
		try {
			const found = await findGame(opening, side, abort.signal);
			game = found;
			guesses = [];
			ply = firstGuess(found, side, opening.moves.length);
			phase = 'guess';
			revision += 1;
		} catch (e) {
			if (!abort.signal.aborted) error = e instanceof Error ? e.message : 'Lichess didn’t answer';
		} finally {
			loading = false;
		}
	}

	/** Winning chances for the side that just moved, from the position after its move */
	async function chanceAfter(position: string) {
		const chess = new Chess(position);
		if (chess.isCheckmate()) return 1;
		if (chess.isDraw()) return 0.5;
		engine ??= new Engine();
		const { score } = await engine.evaluate(position, { depth: 14, movetime: 900 });
		return 1 - winChance(score);
	}

	async function guess(uci: string) {
		if (!game || phase !== 'guess') return;
		const masters = game.moves[ply];
		const chess = new Chess(fen);
		let yours: string;
		try {
			yours = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san;
		} catch {
			return;
		}
		const same = uci.slice(0, 4) === masters.uci.slice(0, 4);
		let result: Verdict = 'same';
		if (!same) {
			phase = 'judging';
			const [mine, theirs] = await Promise.all([
				chanceAfter(chess.fen()),
				chanceAfter(fens[ply + 1])
			]);
			result = verdict(mine, theirs, false);
		}
		guesses = [...guesses, { ply, yours, yoursUci: uci, masters: masters.san, verdict: result }];
		buzz(result === 'miss' ? 'wrong' : result === 'same' ? 'win' : 'right');
		// The master's move goes on the board
		ply += 1;
		phase = 'reveal';
		revision += 1;
	}

	function next() {
		if (!game) return;
		const over = ply >= game.moves.length || guesses.length >= MAX_GUESSES;
		if (over) return finish();
		// Their reply, then your turn again
		phase = 'reply';
		replyTimer = setTimeout(() => {
			ply += 1;
			revision += 1;
			if (!game || ply >= game.moves.length) return finish();
			phase = 'guess';
		}, 400);
	}

	function finish() {
		phase = 'done';
		if (percent > best && guesses.length >= 5) {
			best = percent;
			writeLocal('guess-best', best);
		}
	}

	function onkey(event: KeyboardEvent) {
		if (phase === 'reveal' && event.key === 'Enter') {
			event.preventDefault();
			next();
		}
	}

	/** "Carlsen, M. (2875) vs Grischuk, A. (2775), Norway Blitz 2019. Result 1-0." */
	function gameLine(g: MasterGame) {
		const who = (name: string, elo?: string) => (elo ? `${name} (${elo})` : name);
		const where = [g.event, g.year && !g.event?.includes(g.year) ? g.year : '']
			.filter(Boolean)
			.join(', ');
		return `${who(g.white, g.whiteElo)} vs ${who(g.black, g.blackElo)}${where ? `, ${where}` : ''}. Result ${g.result}.`;
	}

	const VERDICT_TEXT: Record<Verdict, string> = {
		same: 'Same move as the master',
		'as good': 'As good as the master’s move',
		playable: 'Playable, a little worse',
		miss: 'Misses what the position needed'
	};
</script>

<svelte:window onkeydown={onkey} />

<svelte:head>
	<title>Guess the move · Skill Issue</title>
</svelte:head>

<main class="page-enter mx-auto flex max-w-5xl flex-col gap-5 px-4 py-6 md:py-8">
	<a href={resolve('/tools')} class="btn self-start btn-sm hover:preset-tonal">
		<ArrowLeft class="size-4" /> Tools
	</a>

	<header class="flex flex-col gap-1">
		<h1 class="flex items-center gap-3 h3">
			<ScanEye class="size-7 text-accent-icon" aria-hidden="true" /> Guess the move
		</h1>
		{#if !game || phase === 'done'}
			<p class="max-w-prose text-muted">
				Play through a real master game from one side and guess every move before it’s shown. It
				trains what puzzles can’t: quiet moves, plans, and knowing what a position is asking for.
			</p>
		{/if}
	</header>

	{#if !game}
		<section class="flex max-w-xl flex-col gap-4 card preset-filled-surface-100-900 p-5">
			<SegmentedControl value={side} onValueChange={(d) => d.value && (side = d.value as Color)}>
				<SegmentedControl.Label class="text-sm font-medium">You play</SegmentedControl.Label>
				<SegmentedControl.Control>
					<SegmentedControl.Indicator />
					{#each [{ value: 'white', label: 'White' }, { value: 'black', label: 'Black' }] as o (o.value)}
						<SegmentedControl.Item value={o.value}>
							<SegmentedControl.ItemText>{o.label}</SegmentedControl.ItemText>
							<SegmentedControl.ItemHiddenInput />
						</SegmentedControl.Item>
					{/each}
				</SegmentedControl.Control>
			</SegmentedControl>
			<div class="flex flex-col gap-2">
				<p class="text-sm font-medium">Opening</p>
				<div class="flex flex-wrap gap-2">
					{#each OPENINGS as o (o.value)}
						<button
							type="button"
							class="chip {openingValue === o.value ? 'preset-accent' : 'preset-tonal'}"
							aria-pressed={openingValue === o.value}
							onclick={() => (openingValue = o.value)}>{o.label}</button
						>
					{/each}
				</div>
			</div>
			<p class="text-sm text-muted">
				Same move: 3 points. A different move Stockfish rates as good: 2, playable: 1. Up to {MAX_GUESSES}
				moves a game.{#if best}
					Your best: {best}%.{/if}
			</p>
			{#if error}<p class="text-sm text-tint-error" role="alert">
					Couldn’t get a game from Lichess ({error}).
				</p>{/if}
			<button type="button" class="btn-primary self-start" disabled={loading} onclick={start}>
				{#if loading}<Spinner class="size-4" /> Finding a game…{:else}<Play class="size-4" /> Find a game{/if}
			</button>
		</section>
	{:else if phase === 'done'}
		<section class="flex flex-col gap-4 card preset-filled-surface-100-900 p-5" aria-live="polite">
			<div class="flex flex-col gap-1">
				<h2 class="flex items-center gap-2 h4">
					<Trophy class="size-5 text-accent-icon" aria-hidden="true" />
					{percent}%: {score} of {guesses.length * 3} points
				</h2>
				<p class="text-muted">
					{sameCount} of {guesses.length} the master’s own move.{#if percent >= best && guesses.length >= 5}
						Your best yet.{/if}
				</p>
			</div>
			<p>
				You were guessing <strong>{side === 'white' ? game.white : game.black}</strong>: {gameLine(
					game
				)}
			</p>
			<ul class="flex flex-col divide-y divide-surface-200-800 text-sm">
				{#each guesses as g (g.ply)}
					<li class="flex flex-wrap items-center justify-between gap-2 py-1.5">
						<span class="tabular-nums">
							<span class="text-muted">{moveLabel(g.ply)}</span>
							<span class="font-mono">{g.masters}</span>
							{#if g.verdict !== 'same'}<span class="text-muted"
									>· you <span class="font-mono">{g.yours}</span></span
								>{/if}
						</span>
						<span class="badge {g.verdict === 'miss' ? 'preset-tonal' : 'preset-accent-soft'}"
							>{POINTS[g.verdict]} · {g.verdict}</span
						>
					</li>
				{/each}
			</ul>
			<div class="flex flex-wrap gap-2">
				<button type="button" class="btn-primary" disabled={loading} onclick={start}>
					{#if loading}<Spinner class="size-4" />{:else}<RotateCcw class="size-4" />{/if} Another game
				</button>
				<button type="button" class="btn-outline" onclick={() => (game = null)}
					>Change side or opening</button
				>
			</div>
		</section>
	{:else}
		<div class="grid gap-4 md:grid-cols-[minmax(0,28rem)_1fr] md:gap-6">
			<Board
				class="mx-auto w-full max-w-[max(16rem,calc(100dvh-20rem))] md:max-w-none"
				{fen}
				orientation={side}
				movable={phase === 'guess' && turn(ply) === side ? side : undefined}
				{lastMove}
				{arrows}
				{revision}
				onmove={guess}
			/>
			<div class="flex min-w-0 flex-col gap-4">
				<Progress
					value={guesses.length}
					max={Math.min(MAX_GUESSES, Math.ceil((game.moves.length - (guesses[0]?.ply ?? ply)) / 2))}
					class="flex flex-col gap-1.5"
				>
					<div class="flex items-center justify-between text-sm text-muted tabular-nums">
						<Progress.Label
							>Move {Math.floor(ply / 2) + 1} · {guesses.length} guessed</Progress.Label
						>
						<span>{score} points</span>
					</div>
					<Progress.Track class="h-2">
						<Progress.Range class="bg-primary-500 transition-[width] duration-300" />
					</Progress.Track>
				</Progress>
				<section
					class="flex flex-col gap-3 card preset-filled-surface-100-900 p-5"
					aria-live="polite"
				>
					{#if phase === 'guess'}
						<p class="font-semibold">
							{side === 'white' ? 'White' : 'Black'} to play: what did the master play here?
						</p>
						{#if !guesses.length}
							<p class="text-sm text-muted">
								The opening is already played. Who’s playing stays hidden until the end.
							</p>
						{/if}
					{:else if phase === 'judging'}
						<p class="flex items-center gap-2 text-muted">
							<Spinner class="size-4" /> Stockfish is comparing your move with the master’s…
						</p>
					{:else if phase === 'reply'}
						<p class="text-muted">Their reply…</p>
					{:else if last}
						<p class="font-semibold">{VERDICT_TEXT[last.verdict]}</p>
						<p>
							The master played <strong class="font-mono">{last.masters}</strong
							>{#if last.verdict !== 'same'}; you played <span class="font-mono">{last.yours}</span
								>{/if}.
							<span class="text-muted">+{POINTS[last.verdict]}</span>
						</p>
						<button type="button" class="btn-primary self-start" onclick={next}>
							Next <ArrowRight class="size-4" />
						</button>
					{/if}
				</section>
				<button
					type="button"
					class="btn-ghost self-start btn-sm"
					onclick={finish}
					disabled={!guesses.length}
				>
					Finish here and see who it was
				</button>
			</div>
		</div>
	{/if}
</main>
