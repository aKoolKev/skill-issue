<script lang="ts">
	import { onMount, tick } from 'svelte';
	import {
		ArrowRight,
		Check,
		ChevronLeft,
		ChevronRight,
		Eye,
		NotebookPen,
		Play,
		Swords,
		X
	} from '@lucide/svelte';
	import { onDestroy } from 'svelte';
	import { walkLine } from '$lib/refute';
	import { grade as gradeMove, type Verdict } from '$lib/grade';
	import Spinner from './Spinner.svelte';
	import Self from './CardDrill.svelte';
	import SwipeAway from './SwipeAway.svelte';
	import { shortDate } from '$lib/games';
	import type { Card } from '$lib/analysis';
	import { blunderType, gamePhase, isMissedWin, PHASES, TYPES } from '$lib/tactics';
	import { explain } from '$lib/explain';
	import Board from './Board.svelte';
	import ShareCard from './ShareCard.svelte';
	import ClearableTextarea from './ClearableTextarea.svelte';
	import { player } from '$lib/player.svelte';
	import { NOTE_MAX } from '$lib/merge';

	// One flashcard: the position before a blunder; play the move you should have played, then
	// see the answer and what kind of mistake it was. The parent wraps this in {#key card.id}.
	// Once answered, the whole card can also be swiped away; not before, as dragging on the board
	// moves the pieces.
	let {
		card,
		upcoming,
		waiting = false,
		onanswer = () => {},
		onnext = () => {}
	}: {
		card: Card;
		/** The card after this one, seen underneath while this one is swiped away */
		upcoming?: Card;
		/** This is that card underneath: only to look at */
		waiting?: boolean;
		/** Called once, with whether the move played was right (the engine's, or as good) */
		onanswer?: (right: boolean) => void;
		onnext?: () => void;
	} = $props();

	let answer = $state<{ verdict: Verdict; uci: string; refutation: string[] } | null>(null);
	let root: HTMLElement;
	// A new card (the parent re-keys this) starts with its board on screen, not scrolled past or
	// partly under the header
	onMount(() => {
		const top = parseFloat(getComputedStyle(root).scrollMarginTop);
		if (!waiting && root.getBoundingClientRect().top < Math.min(top, scrollY))
			root.scrollIntoView({ block: 'start' });
	});
	/** A move the engine is checking (not its own, not the game's) */
	let checking = $state('');
	let revision = $state(0);

	// Your note: what you were thinking in the game. Written before the answer (saved when you
	// answer), so it's your own reasoning, then shown next to the engine's. Editable after.
	const note = $derived(player.noteFor(card.id));
	let writing = $state(false);
	let draft = $state('');
	let noteBox = $state<HTMLTextAreaElement>();
	async function startNote() {
		draft = note;
		writing = true;
		await tick();
		noteBox?.focus();
	}
	function saveNote() {
		player.saveNote(card.id, draft);
		writing = false;
	}

	async function grade(uci: string) {
		if (answer || checking) return;
		if (writing) saveNote();
		checking = uci || 'none';
		const { verdict, refutation } = await gradeMove(card, uci);
		checking = '';
		answer = { verdict, uci, refutation };
		revision += 1;
		onanswer(verdict !== 'wrong');
	}

	const right = $derived(answer !== null && answer.verdict !== 'wrong');

	const type = $derived(TYPES[blunderType(card)]);
	const why = $derived(explain(card));
	const missed = $derived(isMissedWin(card));
	const squares = (uci: string) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4) });
	type Arrow = { from: string; to: string; color: 'green' | 'red' };
	const arrows = $derived.by((): Arrow[] => {
		if (!answer) return [];
		const shown: Arrow[] = [{ ...squares(card.bestUci), color: 'green' }];
		if (answer.uci && answer.verdict !== 'best')
			shown.unshift({ ...squares(answer.uci), color: right ? 'green' : 'red' });
		return shown;
	});
	const pct = (chance: number) => `${Math.round(chance * 100)}%`;

	// "Why it fails": after a wrong answer, step through the move tried (or the game's, after
	// Show answer) and how the opponent punishes it. step -1 is the card's own position.
	const steps = $derived(
		answer && answer.verdict === 'wrong' && answer.refutation.length
			? walkLine(card.fen, answer.uci || card.playedUci, answer.refutation)
			: []
	);
	let step = $state(-1);
	let playing: ReturnType<typeof setInterval> | undefined;
	onDestroy(() => clearInterval(playing));
	const shownFen = $derived(step >= 0 ? steps[step].fen : card.fen);
	const shownMove = $derived(step >= 0 ? steps[step].lastMove : undefined);

	/** Shows one step of the line (-1: back to the puzzle), stopping any playback */
	function goTo(next: number) {
		clearInterval(playing);
		step = Math.max(-1, Math.min(steps.length - 1, next));
	}
	/** Plays the whole line from the puzzle position, a move a second */
	function playLine() {
		goTo(-1);
		playing = setInterval(() => {
			if (step >= steps.length - 1) clearInterval(playing);
			else step += 1;
		}, 900);
	}
</script>

{#snippet noteEditor(label: string, hint: string)}
	<div class="flex flex-col gap-1">
		<label for="note-{card.id}" class="text-sm font-medium">{label}</label>
		<ClearableTextarea
			id="note-{card.id}"
			rows={2}
			maxlength={NOTE_MAX}
			clearLabel="Clear note"
			aria-describedby="note-hint-{card.id}"
			bind:value={draft}
			bind:ref={noteBox}
		/>
		<p id="note-hint-{card.id}" class="text-xs text-muted">{hint}</p>
	</div>
{/snippet}

{#snippet next()}
	{#if upcoming}<Self card={upcoming} waiting />{/if}
{/snippet}

{#if waiting}
	{@render drill()}
{:else}
	<SwipeAway
		enabled={Boolean(answer) && !writing}
		onswipe={onnext}
		under={next}
		mouseFrom="div[data-board]"
	>
		{@render drill()}
	</SwipeAway>
{/if}

{#snippet drill()}
	<!-- On phones the board shrinks on short screens, so the question and its buttons fit under it -->
	<div bind:this={root} class="grid scroll-mt-20 gap-3 md:grid-cols-[minmax(0,28rem)_1fr] md:gap-6">
		<Board
			class="mx-auto max-w-[max(16rem,calc(100dvh-21rem))] md:max-w-none"
			fen={shownFen}
			orientation={card.color}
			movable={answer || checking ? undefined : card.color}
			lastMove={shownMove}
			arrows={step >= 0 ? [] : arrows}
			{revision}
			onmove={grade}
		/>

		<div class="flex min-w-0 flex-col gap-3 md:gap-4">
			<div class="flex flex-col gap-0.5 md:gap-1">
				<p class="text-sm text-muted">
					Move {card.moveNumber} vs {card.opponent} ·
					<span class="capitalize">{card.timeClass}</span>
					· {shortDate(card.endTime)}
				</p>
				<h2 class="text-lg font-semibold md:h4">
					{card.color === 'white' ? 'White' : 'Black'} to move.
					{missed ? 'Your opponent just blundered. Punish it.' : 'Find the best move.'}
				</h2>
				{#if !answer}
					<p class="text-sm text-muted">
						In the game you went from {pct(card.before)} winning chances to {pct(card.after)} here.
					</p>
				{/if}
			</div>

			{#if checking}
				<p class="flex items-center gap-2 text-sm text-muted" aria-live="polite">
					<Spinner /> Checking your move…
				</p>
			{:else if !answer}
				{#if writing}
					{@render noteEditor(
						'Before you look: what were you thinking in the game?',
						'Saved when you answer, then shown next to the engine’s idea.'
					)}
				{/if}
				<div class="flex flex-wrap gap-2">
					<button type="button" class="btn preset-tonal" onclick={() => grade('')}>
						<Eye class="size-4" /> Show answer
					</button>
					{#if !writing && !note}
						<button type="button" class="btn hover:preset-tonal" onclick={startNote}>
							<NotebookPen class="size-4" /> What were you thinking?
						</button>
					{/if}
				</div>
			{:else}
				<div
					class="flex flex-col gap-2 card p-4 {right ? 'bg-success-500/15' : 'bg-error-500/15'}"
					aria-live="polite"
				>
					<!-- The verdict and Next first, so on a phone both are right under the board -->
					<div class="flex items-center justify-between gap-3">
						<p class="flex items-center gap-2 font-semibold">
							{#if answer.verdict === 'best'}
								<Check class="size-5" /> That’s it!
							{:else if answer.verdict === 'also-good'}
								<Check class="size-5" /> That works too!
							{:else}
								<X class="size-5" /> {answer.uci ? 'Not quite.' : 'Here’s the answer.'}
							{/if}
						</p>
						<button type="button" class="btn shrink-0 preset-accent" onclick={onnext}>
							Next <ArrowRight class="size-4" />
						</button>
					</div>
					<p>
						{answer.verdict === 'also-good' ? 'Also good, the engine’s pick:' : 'Best:'}
						<strong class="font-mono">{card.best}</strong>
						{#if card.line.length > 1}
							<span class="font-mono text-sm opacity-80">→ {card.line.slice(1).join(' ')}</span>
						{/if}
					</p>
					<p class="text-sm">{why.best}</p>
					<p class="text-sm">
						In the game you played <strong class="font-mono">{card.played}</strong>.
						{why.played ?? ''}
					</p>
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- chess.com or Lichess, not this app -->
					<a href={card.gameId} target="_blank" rel="noreferrer" class="anchor text-sm"
						>Open the game on {card.gameId.includes('lichess.org') ? 'Lichess' : 'chess.com'}</a
					>
				</div>
				{#if writing}
					<div class="flex flex-col gap-2 card preset-filled-surface-100-900 p-4">
						{@render noteEditor(
							`What were you thinking when you played ${card.played}?`,
							'In a sentence or two. Seeing your own reasoning next to the engine’s is what makes the lesson stick.'
						)}
						<div class="flex gap-2">
							<button type="button" class="btn preset-accent btn-sm" onclick={saveNote}
								>Save note</button
							>
							<button
								type="button"
								class="btn btn-sm hover:preset-tonal"
								onclick={() => (writing = false)}>Cancel</button
							>
						</div>
					</div>
				{:else if note}
					<figure class="flex flex-col gap-1 card preset-filled-surface-100-900 p-4">
						<figcaption class="flex items-center justify-between gap-2">
							<span class="flex items-center gap-2 h6">
								<NotebookPen class="size-4 text-accent-icon" aria-hidden="true" /> What you thought
							</span>
							<button type="button" class="btn btn-sm hover:preset-tonal" onclick={startNote}
								>Edit</button
							>
						</figcaption>
						<blockquote class="text-sm break-words whitespace-pre-line">{note}</blockquote>
						<p class="text-xs text-muted">
							Compare it with the engine’s idea above: what did you miss?
						</p>
					</figure>
				{:else}
					<button
						type="button"
						class="btn self-start btn-sm hover:preset-tonal"
						onclick={startNote}
					>
						<NotebookPen class="size-4" /> Note what you were thinking
					</button>
				{/if}
				{#if steps.length > 1}
					<!-- Why it fails: the punishment, one move at a time on the board above -->
					<section
						class="flex flex-col gap-2 card preset-filled-surface-100-900 p-4"
						aria-labelledby="why-fails-{card.id}"
					>
						<div class="flex items-center justify-between gap-2">
							<h3 id="why-fails-{card.id}" class="flex items-center gap-2 h6">
								<Swords class="size-4 text-tint-error" aria-hidden="true" /> Why it fails
							</h3>
							<div class="flex gap-1">
								<button
									type="button"
									class="btn-icon preset-tonal"
									aria-label="Previous move"
									disabled={step < 0}
									onclick={() => goTo(step - 1)}><ChevronLeft class="size-4" /></button
								>
								<button
									type="button"
									class="btn-icon preset-tonal"
									aria-label="Next move"
									disabled={step >= steps.length - 1}
									onclick={() => goTo(step + 1)}><ChevronRight class="size-4" /></button
								>
								<button
									type="button"
									class="btn-icon preset-tonal"
									aria-label="Play the line"
									onclick={playLine}><Play class="size-4" /></button
								>
							</div>
						</div>
						<p class="text-sm text-muted">
							After {steps[0].san}, {missed
								? 'your opponent gets away'
								: 'your opponent punishes it'}. Their moves are in red; tap any move to see it on
							the board.
						</p>
						<ol class="flex flex-wrap gap-1 font-mono text-sm" aria-label="The line">
							{#each steps as s, i (i)}
								<li>
									<button
										type="button"
										class="chip {step === i
											? 'preset-accent'
											: s.by === 'them'
												? 'bg-error-500/15'
												: 'preset-tonal'}"
										aria-current={step === i ? 'step' : undefined}
										onclick={() => goTo(i)}
										>{#if s.number}<span class="opacity-60">{s.number}</span>{/if}{s.san}<span
											class="sr-only">{s.by === 'them' ? ' (theirs)' : ' (yours)'}</span
										></button
									>
								</li>
							{/each}
						</ol>
						{#if step >= 0}
							<button
								type="button"
								class="btn self-start btn-sm hover:preset-tonal"
								onclick={() => goTo(-1)}>Back to the puzzle</button
							>
						{/if}
					</section>
				{/if}
				<div class="flex flex-col gap-1 text-sm">
					<div class="flex flex-wrap gap-1.5">
						<span class="chip bg-warning-500/15 text-xs">{type.label}</span>
						<span class="chip preset-tonal text-xs">{PHASES[gamePhase(card)]}</span>
						{#if missed}<span class="chip preset-accent-soft text-xs">Missed win</span>{/if}
					</div>
					<p class="text-muted">{type.about}</p>
				</div>
				<ShareCard {card} class="self-start" />
			{/if}
		</div>
	</div>
{/snippet}
