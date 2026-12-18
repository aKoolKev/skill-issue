<script lang="ts">
	import { onDestroy } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { Chess } from 'chess.js';
	import { SegmentedControl } from '@skeletonlabs/skeleton-svelte';
	import {
		ArrowLeft,
		BookOpenCheck,
		Check,
		Eye,
		Play,
		RotateCcw,
		Settings2,
		X
	} from '@lucide/svelte';
	import Board from '$lib/components/Board.svelte';
	import ClearableInput from '$lib/components/ClearableInput.svelte';
	import Spinner from '$lib/components/Spinner.svelte';
	import { readLocal, writeLocal } from '$lib/storage';
	import { buzz } from '$lib/haptics';
	import type { Color } from '$lib/games';
	import { loadBook, positionKey, type Book, type Line } from '$lib/openings';
	import { bookMoves, familyBook, familyList, movesFrom, pickReply } from '$lib/openingDrill';

	// Opening drill ($lib/openingDrill.ts): you play one side of an opening; the other side
	// answers from the book, a different line each time (more often where there's more theory).
	// Play a move that isn't book and you see the book's moves and try again.
	let book = $state.raw<Book | null>(null);
	loadBook().then((b) => (book = b));

	let color = $state<Color>(readLocal<Color>('drill-color', 'white'));
	let family = $state<string | null>(readLocal<string | null>('drill-family', null));
	// The Library's "Drill it" links pick the opening and side: ?family=Sicilian+Defense&color=black
	const linked = page.url.searchParams;
	const linkedFamily = linked.get('family');
	const linkedColor = linked.get('color');
	if (linkedFamily) {
		family = linkedFamily;
		writeLocal('drill-family', linkedFamily);
	}
	if (linkedColor === 'white' || linkedColor === 'black') {
		color = linkedColor;
		writeLocal('drill-color', linkedColor);
	}
	let query = $state('');
	let phase = $state<'setup' | 'play' | 'end'>('setup');

	let chess = new Chess();
	let fen = $state(chess.fen());
	let lastMove = $state<[string, string] | undefined>();
	let revision = $state(0);
	let arrows = $state<{ from: string; to: string; color: 'green' | 'red' }[]>([]);
	let feedback = $state<{ right: boolean; played: string; book: string[] } | null>(null);
	let waiting = $state(false);
	let firstTry = $state(0);
	let asked = $state(0);
	let missedThis = false;
	let reached = $state<Line | null>(null);
	let timer: ReturnType<typeof setTimeout> | undefined;
	onDestroy(() => clearTimeout(timer));

	const families = $derived(book ? familyList(book) : []);
	const matches = $derived.by(() => {
		const q = query.trim().toLowerCase();
		return (q ? families.filter((f) => f.name.toLowerCase().includes(q)) : families).slice(0, 8);
	});
	const tree = $derived(book ? bookMoves(familyBook(book, family)) : null);
	const yourTurn = $derived((fen.split(' ')[1] === 'w') === (color === 'white'));

	function choose(name: string | null) {
		family = name;
		writeLocal('drill-family', name);
	}
	function setColor(value: Color) {
		color = value;
		writeLocal('drill-color', value);
	}

	function start() {
		if (!book) return;
		clearTimeout(timer);
		chess = new Chess();
		fen = chess.fen();
		lastMove = undefined;
		arrows = [];
		feedback = null;
		firstTry = asked = 0;
		missedThis = false;
		reached = null;
		phase = 'play';
		revision += 1;
		if (color === 'black') reply();
		else checkEnd();
	}

	function playSan(san: string) {
		const move = chess.move(san);
		fen = chess.fen();
		lastMove = [move.from, move.to];
		reached = book?.byPosition.get(positionKey(fen)) ?? reached;
		revision += 1;
	}

	/** Out of book for whoever is to move: the drill is over */
	function checkEnd() {
		if (!tree || movesFrom(tree, fen).length) return false;
		phase = 'end';
		buzz('win');
		return true;
	}

	function reply() {
		if (!tree || checkEnd()) return;
		waiting = true;
		timer = setTimeout(() => {
			waiting = false;
			const san = pickReply(movesFrom(tree, fen));
			if (!san) return checkEnd();
			playSan(san);
			checkEnd();
		}, 450);
	}

	const squares = (san: string) => {
		const move = new Chess(fen).move(san);
		return { from: move.from, to: move.to };
	};

	function move(uci: string) {
		if (!tree || phase !== 'play' || waiting || !yourTurn) return;
		const options = movesFrom(tree, fen);
		let san: string;
		try {
			san = new Chess(fen).move({
				from: uci.slice(0, 2),
				to: uci.slice(2, 4),
				promotion: uci[4]
			}).san;
		} catch {
			revision += 1;
			return;
		}
		const shown = options.slice(0, 3).map(([m]) => m);
		if (!missedThis) asked += 1;
		if (options.some(([m]) => m === san)) {
			if (!missedThis) firstTry += 1;
			missedThis = false;
			arrows = [];
			feedback = { right: true, played: san, book: shown.filter((m) => m !== san) };
			buzz('right');
			playSan(san);
			reply();
		} else {
			missedThis = true;
			feedback = { right: false, played: san, book: shown };
			arrows = [
				...shown.map((m) => ({ ...squares(m), color: 'green' as const })),
				{ from: uci.slice(0, 2), to: uci.slice(2, 4), color: 'red' as const }
			];
			buzz('wrong');
			revision += 1;
		}
	}

	/** Plays the main book move for you */
	function showMe() {
		if (!tree) return;
		const [main] = movesFrom(tree, fen);
		if (!main) return;
		if (!missedThis) asked += 1;
		missedThis = false;
		arrows = [];
		feedback = null;
		playSan(main[0]);
		reply();
	}

	const label = $derived(family ?? 'Any opening');
</script>

<svelte:head>
	<title>Opening drill · Skill Issue</title>
</svelte:head>

<main class="page-enter mx-auto flex max-w-5xl flex-col gap-5 px-4 py-6 md:py-8">
	<a href={resolve('/tools')} class="btn self-start btn-sm hover:preset-tonal">
		<ArrowLeft class="size-4" /> Tools
	</a>

	<header class="flex flex-col gap-1">
		<h1 class="flex items-center gap-3 h3">
			<BookOpenCheck class="size-7 text-accent-icon" aria-hidden="true" /> Opening drill
		</h1>
		{#if phase === 'setup'}
			<p class="max-w-prose text-muted">
				Play your side of an opening. The other side answers from the book with a different line
				each time, so you meet the replies you haven’t prepared for.
			</p>
		{/if}
	</header>

	{#if !book}
		<p class="flex items-center gap-2 text-muted"><Spinner /> Loading the opening book…</p>
	{:else if phase === 'setup'}
		<section class="flex flex-col gap-4 card preset-filled-surface-100-900 p-5" aria-label="Setup">
			<div class="flex flex-col gap-2">
				<h2 class="h6">Your side</h2>
				<SegmentedControl value={color} onValueChange={(d) => setColor(d.value as Color)}>
					<SegmentedControl.Label class="sr-only">Your side</SegmentedControl.Label>
					<SegmentedControl.Control class="self-start">
						<SegmentedControl.Indicator />
						{#each ['white', 'black'] as const as c (c)}
							<SegmentedControl.Item value={c}>
								<SegmentedControl.ItemText
									>{c === 'white' ? 'White' : 'Black'}</SegmentedControl.ItemText
								>
								<SegmentedControl.ItemHiddenInput />
							</SegmentedControl.Item>
						{/each}
					</SegmentedControl.Control>
				</SegmentedControl>
			</div>

			<div class="flex flex-col gap-2">
				<h2 class="h6">Opening</h2>
				<div class="flex max-w-sm flex-col gap-1">
					<label for="drill-search" class="text-sm">Find an opening</label>
					<ClearableInput
						id="drill-search"
						clearLabel="Clear the search"
						placeholder="e.g. Sicilian, London, Caro-Kann"
						bind:value={query}
					/>
				</div>
				<ul class="flex flex-wrap gap-2" aria-label="Openings">
					{#if !query.trim()}
						<li>
							<button
								type="button"
								class="chip {family === null ? 'preset-accent' : 'preset-tonal'}"
								aria-pressed={family === null}
								onclick={() => choose(null)}>Any opening</button
							>
						</li>
					{/if}
					{#each matches as f (f.name)}
						<li>
							<button
								type="button"
								class="chip {family === f.name ? 'preset-accent' : 'preset-tonal'}"
								aria-pressed={family === f.name}
								onclick={() => choose(f.name)}
								>{f.name} <span class="opacity-70">· {f.lines} lines</span></button
							>
						</li>
					{:else}
						<li class="text-sm text-muted">No opening by that name.</li>
					{/each}
				</ul>
			</div>

			<button type="button" class="btn self-start preset-accent btn-lg" onclick={start}>
				<Play class="size-5" /> Start: {label} as {color === 'white' ? 'White' : 'Black'}
			</button>
		</section>
	{:else}
		<div class="grid gap-4 md:grid-cols-[minmax(0,28rem)_1fr] md:gap-6">
			<!-- data-fen: the position, for tests -->
			<div
				class="mx-auto w-full max-w-[max(16rem,calc(100dvh-20rem))] md:max-w-none"
				data-fen={fen}
			>
				<Board
					{fen}
					orientation={color}
					movable={phase === 'play' && !waiting && yourTurn ? color : undefined}
					{lastMove}
					{arrows}
					{revision}
					onmove={move}
				/>
			</div>
			<div class="flex min-w-0 flex-col gap-3">
				<div class="flex flex-col gap-1">
					<p class="text-sm text-muted tabular-nums">
						{label} as {color === 'white' ? 'White' : 'Black'} · {firstTry} of {asked} book moves first
						try
					</p>
					<h2 class="text-lg font-semibold md:h4">{reached?.name ?? 'Starting position'}</h2>
				</div>

				{#if phase === 'end'}
					<div class="flex flex-col gap-2 card bg-success-500/15 p-4" aria-live="polite">
						<p class="flex items-center gap-2 font-semibold">
							<Check class="size-5" /> End of the book
						</p>
						<p class="text-sm">
							{reached
								? `You reached ${reached.name} (${reached.eco}). From here it’s plans, not memory.`
								: 'The book stops here.'}
							{firstTry} of {asked} moves right on the first try.
						</p>
						<div class="flex flex-wrap gap-2">
							<button type="button" class="btn preset-accent btn-sm" onclick={start}>
								<RotateCcw class="size-4" /> Another line
							</button>
							<button
								type="button"
								class="btn preset-tonal btn-sm"
								onclick={() => (phase = 'setup')}
							>
								<Settings2 class="size-4" /> Change opening
							</button>
						</div>
					</div>
				{:else}
					<div aria-live="polite" class="flex flex-col gap-2">
						{#if feedback && !feedback.right}
							<div class="flex flex-col gap-2 card bg-error-500/15 p-4">
								<p class="flex items-center gap-2 font-semibold">
									<X class="size-5" />
									{feedback.played} isn’t in the {family ? family : 'book'} here
								</p>
								<p class="text-sm">
									The book plays <strong class="font-mono">{feedback.book.join(', ')}</strong> (green
									arrows). Try again.
								</p>
							</div>
						{:else if feedback?.right}
							<p class="flex items-center gap-2 text-sm">
								<Check class="size-4 text-tint-success" aria-hidden="true" />
								{feedback.played} is book.{feedback.book.length
									? ` Also book: ${feedback.book.join(', ')}.`
									: ''}
							</p>
						{/if}
						<p class="flex items-center gap-2 text-sm text-muted">
							{#if waiting}<Spinner /> Their move…{:else if yourTurn}Your move.{/if}
						</p>
					</div>
					<div class="flex flex-wrap gap-2">
						<button
							type="button"
							class="btn preset-tonal btn-sm"
							disabled={waiting || !yourTurn}
							onclick={showMe}
						>
							<Eye class="size-4" /> Show me
						</button>
						<button type="button" class="btn btn-sm hover:preset-tonal" onclick={start}>
							<RotateCcw class="size-4" /> Start over
						</button>
						<button
							type="button"
							class="btn btn-sm hover:preset-tonal"
							onclick={() => (phase = 'setup')}
						>
							<Settings2 class="size-4" /> Change opening
						</button>
					</div>
				{/if}
			</div>
		</div>
	{/if}
</main>
