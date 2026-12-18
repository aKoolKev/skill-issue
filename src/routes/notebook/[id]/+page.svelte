<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { Dialog, Portal, SegmentedControl, Switch } from '@skeletonlabs/skeleton-svelte';
	import {
		ArrowLeft,
		Check,
		ChevronFirst,
		ChevronLast,
		ChevronLeft,
		ChevronRight,
		Copy,
		Eye,
		FlipVertical2,
		Lightbulb,
		RotateCcw,
		Trash2,
		Undo2,
		Upload
	} from '@lucide/svelte';
	import Board from '$lib/components/Board.svelte';
	import { buzz } from '$lib/haptics';
	import { rise } from '$lib/motion';
	import BoardEditor from '$lib/components/BoardEditor.svelte';
	import ClearableInput from '$lib/components/ClearableInput.svelte';
	import ClearableTextarea from '$lib/components/ClearableTextarea.svelte';
	import NoteEditor from '$lib/components/NoteEditor.svelte';
	import NoteText from '$lib/components/NoteText.svelte';
	import Spinner from '$lib/components/Spinner.svelte';
	import { notebook } from '$lib/notebook.svelte';
	import { readLocal, writeLocal } from '$lib/storage';
	import {
		EMPTY_BOARD,
		START_FEN,
		importText,
		moveNumber,
		noteAt,
		playAt,
		positionProblem,
		positions,
		sameMove,
		setupFen,
		studyPgn,
		titleOf,
		turnOf,
		withNote,
		type NoteMove,
		type Side,
		type Study
	} from '$lib/notebook';

	// One Notebook study ($lib/notebook.ts). Four modes: Set up (lay out the starting position),
	// Write (play the line and write a note on each position), Play through (step along reading
	// the notes) and Quiz (find your side's moves; the other side answers from the study).
	type Mode = 'setup' | 'write' | 'play' | 'quiz';
	const MODES = [
		{ value: 'setup', label: 'Set up' },
		{ value: 'write', label: 'Write' },
		{ value: 'play', label: 'Play through' },
		{ value: 'quiz', label: 'Quiz' }
	] as const;

	const id = $derived(page.params.id ?? '');
	const study = $derived(notebook.byId(id));
	const steps = $derived(study ? positions(study) : []);
	const last = $derived(steps.length - 1);

	let mode = $state<Mode>('play');
	let step = $state(0);
	/** Dots on the squares a picked piece can reach, in Write and Quiz (off makes the quiz harder) */
	let showDests = $state(readLocal<boolean>('notebook-dests', true));
	function setDests(on: boolean) {
		showDests = on;
		writeLocal('notebook-dests', on);
	}
	let revision = $state(0);

	onMount(() => {
		void notebook.open(Boolean(page.data.user));
		const leave = () => notebook.flush();
		addEventListener('pagehide', leave);
		return () => removeEventListener('pagehide', leave);
	});
	onDestroy(() => {
		notebook.flush();
		clearTimeout(replyTimer);
		clearTimeout(copiedTimer);
	});

	function update(next: Study) {
		notebook.put(next);
	}

	function setMode(next: Mode) {
		mode = next;
		if (next === 'setup' && study) startSetup(study);
		if (next === 'quiz') resetQuiz();
		if (next === 'play') step = 0;
		step = Math.min(step, last);
	}

	const flip = () =>
		study && update({ ...study, orientation: study.orientation === 'white' ? 'black' : 'white' });

	// ── Set up ──────────────────────────────────────────────────────────
	let layout = $state(START_FEN.split(' ')[0]);
	let setupTurn = $state<Side>('white');
	let source = $state('');
	let loadError = $state('');

	function startSetup(s: Study) {
		layout = s.start.split(' ')[0];
		setupTurn = turnOf(s.start);
	}
	// Once the study has loaded: a blank one (just made) opens in Set up, the rest in Play through
	let started = false;
	$effect(() => {
		if (!study || started) return;
		started = true;
		const blank =
			!study.moves.length && !study.startNote && !study.title && study.start === START_FEN;
		if (blank) setMode('setup');
	});

	const draft = $derived(setupFen(layout, setupTurn));
	const problem = $derived(positionProblem(draft));
	const unchanged = $derived(study?.start === draft);

	function usePosition() {
		if (!study || problem) return;
		update({ ...study, start: draft, startNote: study.startNote, moves: [] });
		step = 0;
		mode = 'write';
	}

	function importSource() {
		const read = importText(source);
		if (!read || !study) {
			loadError = 'That isn’t a FEN or PGN I can read. Check it and try again.';
			return;
		}
		update({ ...study, ...read });
		source = '';
		loadError = '';
		step = 0;
		mode = read.moves.length ? 'play' : 'write';
	}

	// ── Write ───────────────────────────────────────────────────────────
	let dropped = $state<{ at: number; moves: NoteMove[] } | null>(null);

	function record(uci: string) {
		if (!study) return;
		const played = playAt(study, step, uci);
		if (!played) {
			revision += 1;
			return;
		}
		if (played.study !== study) update(played.study);
		dropped = played.dropped.length ? { at: step, moves: played.dropped } : null;
		step += 1;
	}

	function undoDrop() {
		if (!study || !dropped) return;
		update({ ...study, moves: [...study.moves.slice(0, dropped.at), ...dropped.moves] });
		step = dropped.at;
		dropped = null;
	}

	function deleteFromHere() {
		if (!study || step >= study.moves.length) return;
		dropped = { at: step, moves: study.moves.slice(step) };
		update({ ...study, moves: study.moves.slice(0, step) });
	}

	const note = $derived(study ? noteAt(study, step) : '');
	const setNote = (text: string) => study && update(withNote(study, step, text));

	// ── Step controls (Write and Play through) ──────────────────────────
	const go = (to: number) => {
		step = Math.max(0, Math.min(last, to));
		dropped = null;
	};

	function onkeydown(event: KeyboardEvent) {
		if (mode !== 'write' && mode !== 'play') return;
		const target = event.target as HTMLElement;
		if (target.closest('input, textarea, [contenteditable]')) return;
		const moves = { ArrowLeft: step - 1, ArrowRight: step + 1, Home: 0, End: last };
		if (event.key in moves) {
			event.preventDefault();
			go(moves[event.key as keyof typeof moves]);
		}
	}

	// ── Quiz ────────────────────────────────────────────────────────────
	let quizSide = $state<Side>('white');
	let quizStep = $state(0);
	let missedHere = $state(false);
	let missed = $state(0);
	let firstTry = $state(0);
	let showMove = $state(false);
	let showHint = $state(false);
	let wrong = $state(false);
	/** The note on the position your last right move reached: it explains that move */
	let lastNote = $state('');
	let replyTimer: ReturnType<typeof setTimeout> | undefined;

	const myMoves = $derived(
		study ? study.moves.filter((_, i) => turnOf(steps[i]?.fen ?? START_FEN) === quizSide) : []
	);
	const quizDone = $derived(Boolean(study) && quizStep >= (study?.moves.length ?? 0));
	const quizTurn = $derived(turnOf(steps[quizStep]?.fen ?? START_FEN));
	const yourMove = $derived(!quizDone && quizTurn === quizSide);
	const expected = $derived(study?.moves[quizStep]);

	function resetQuiz(side = quizSide) {
		clearTimeout(replyTimer);
		quizSide = side;
		quizStep = 0;
		missed = 0;
		firstTry = 0;
		lastNote = '';
		clearTry();
		if (study && study.orientation !== side) update({ ...study, orientation: side });
		reply();
	}

	function clearTry() {
		missedHere = false;
		showMove = false;
		showHint = false;
		wrong = false;
	}

	/** The other side plays the study's move after a moment */
	function reply() {
		clearTimeout(replyTimer);
		replyTimer = setTimeout(() => {
			if (mode !== 'quiz' || quizDone || yourMove) return;
			quizStep += 1;
			clearTry();
			reply();
		}, 550);
	}

	function answer(uci: string) {
		if (!expected || !study) return;
		if (sameMove(uci, expected.uci)) {
			if (!missedHere && !showMove) firstTry += 1;
			quizStep += 1;
			// The last move of the line is a little win; any other right move a tick
			buzz(quizStep >= study.moves.length ? 'win' : 'right');
			lastNote = noteAt(study, quizStep);
			clearTry();
			reply();
		} else {
			buzz('wrong');
			if (!missedHere) missed += 1;
			missedHere = true;
			wrong = true;
			revision += 1;
		}
	}

	// ── The board in each mode ──────────────────────────────────────────
	const shown = $derived(mode === 'quiz' ? quizStep : step);
	const position = $derived(steps[Math.min(shown, last)]);
	const movable = $derived.by<Side | undefined>(() => {
		if (!position) return undefined;
		if (mode === 'write') return turnOf(position.fen);
		if (mode === 'quiz' && yourMove) return quizSide;
		return undefined;
	});
	const arrows = $derived(
		mode === 'quiz' && showMove && expected
			? [
					{
						from: expected.uci.slice(0, 2),
						to: expected.uci.slice(2, 4),
						color: 'green' as const
					}
				]
			: []
	);

	// ── Notation: the FEN and PGN, live as you set up or play ──────────
	type Format = 'fen' | 'pgn';
	let format = $state<Format>('pgn');
	/** Set up shows the position being laid out; the other modes the step on the board */
	const notation = $derived.by(() => {
		if (!study) return '';
		if (mode === 'setup') return draft;
		if (format === 'fen') return position?.fen ?? study.start;
		return studyPgn(study);
	});
	let copied = $state(false);
	let copiedTimer: ReturnType<typeof setTimeout> | undefined;
	async function copyNotation() {
		try {
			await navigator.clipboard.writeText(notation);
			copied = true;
			clearTimeout(copiedTimer);
			copiedTimer = setTimeout(() => (copied = false), 1800);
		} catch {
			copied = false;
		}
	}

	let confirmDelete = $state(false);
	function deleteStudy() {
		notebook.remove(id);
		confirmDelete = false;
		void goto(resolve('/notebook'));
	}

	const label = (i: number) => {
		if (!study) return '';
		const { number, white } = moveNumber(study.start, i);
		return white ? `${number}.` : i === 0 ? `${number}…` : '';
	};
</script>

<svelte:head>
	<title>{study ? titleOf(study) : 'Study'} · Notebook · Skill Issue</title>
</svelte:head>

<svelte:window {onkeydown} />

{#snippet segments<T extends string>(
	name: string,
	value: T,
	options: readonly { value: T; label: string }[],
	onpick: (value: T) => void
)}
	<SegmentedControl {value} onValueChange={(d) => onpick(d.value as T)}>
		<SegmentedControl.Label class="sr-only">{name}</SegmentedControl.Label>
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

{#snippet moveList(current: number, clickable: boolean)}
	{#if study?.moves.length}
		<ol class="flex flex-wrap items-center gap-x-1 gap-y-1.5 text-sm" aria-label="Moves">
			{#each study.moves as move, i (i)}
				<li class="flex items-center gap-1">
					{#if label(i)}<span class="text-muted tabular-nums">{label(i)}</span>{/if}
					<button
						type="button"
						class="chip font-mono {current === i + 1
							? 'preset-accent'
							: 'preset-tonal'} {move.note.trim() ? 'underline decoration-dotted' : ''}"
						disabled={!clickable}
						aria-current={current === i + 1 ? 'step' : undefined}
						title={move.note.trim() ? 'Has a note' : undefined}
						onclick={() => go(i + 1)}>{move.san}</button
					>
				</li>
			{/each}
		</ol>
	{:else}
		<p class="text-sm text-muted">No moves yet.</p>
	{/if}
{/snippet}

{#snippet stepper()}
	<div class="flex items-center gap-1" role="group" aria-label="Step through">
		<button
			type="button"
			class="btn-icon preset-tonal"
			aria-label="To the start"
			title="To the start (Home)"
			disabled={step === 0}
			onclick={() => go(0)}><ChevronFirst class="size-4" /></button
		>
		<button
			type="button"
			class="btn-icon preset-tonal"
			aria-label="Back one move"
			title="Back (←)"
			disabled={step === 0}
			onclick={() => go(step - 1)}><ChevronLeft class="size-4" /></button
		>
		<span class="min-w-16 text-center text-sm text-muted tabular-nums">{step} / {last}</span>
		<button
			type="button"
			class="btn-icon preset-tonal"
			aria-label="Forward one move"
			title="Forward (→)"
			disabled={step >= last}
			onclick={() => go(step + 1)}><ChevronRight class="size-4" /></button
		>
		<button
			type="button"
			class="btn-icon preset-tonal"
			aria-label="To the end"
			title="To the end (End)"
			disabled={step >= last}
			onclick={() => go(last)}><ChevronLast class="size-4" /></button
		>
	</div>
{/snippet}

<main class="page-enter mx-auto flex max-w-5xl flex-col gap-5 px-4 py-6 md:py-8">
	<a href={resolve('/notebook')} class="btn self-start btn-sm hover:preset-tonal">
		<ArrowLeft class="size-4" /> Notebook
	</a>

	{#if !notebook.ready}
		<p class="flex items-center gap-2 text-muted"><Spinner class="size-4" /> Opening…</p>
	{:else if !study}
		<div class="flex flex-col items-start gap-3 card preset-filled-surface-100-900 p-6">
			<h1 class="h3">This study isn’t here</h1>
			<p class="text-muted">It may have been deleted, or saved on another device.</p>
			<a href={resolve('/notebook')} class="btn preset-accent">Back to the Notebook</a>
		</div>
	{:else}
		<!-- After a click or tap, ← and → step through the moves instead of switching modes -->
		<div
			role="presentation"
			onpointerup={() => setTimeout(() => (document.activeElement as HTMLElement | null)?.blur())}
		>
			{@render segments('Mode', mode, MODES, setMode)}
		</div>

		<div class="grid gap-5 md:grid-cols-[minmax(0,28rem)_1fr] md:items-start">
			<div class="flex flex-col gap-3">
				{#if mode === 'setup'}
					<BoardEditor
						board={layout}
						orientation={study.orientation}
						onchange={(b) => (layout = b)}
					/>
				{:else if position}
					<Board
						fen={position.fen}
						orientation={study.orientation}
						{movable}
						dests={showDests}
						lastMove={position.lastMove}
						{arrows}
						{revision}
						onmove={mode === 'quiz' ? answer : record}
						class="overflow-hidden rounded-container"
					/>
				{/if}
				<div class="flex flex-wrap items-center justify-between gap-2">
					{#if mode === 'write' || mode === 'play'}
						{@render stepper()}
					{:else}
						<span></span>
					{/if}
					<button
						type="button"
						class="btn-icon preset-tonal"
						aria-label="Flip the board"
						title="Flip the board"
						onclick={flip}><FlipVertical2 class="size-4" /></button
					>
				</div>
				{#if mode === 'write' || mode === 'quiz'}
					<Switch
						class="flex items-center justify-between gap-4"
						checked={showDests}
						onCheckedChange={(d) => setDests(d.checked)}
					>
						<Switch.Label class="flex flex-col">
							<span class="text-sm font-medium">Show legal moves</span>
							<span class="text-xs text-muted">Dots where the piece you pick can go</span>
						</Switch.Label>
						<Switch.Control class="shrink-0">
							<Switch.Thumb />
						</Switch.Control>
						<Switch.HiddenInput />
					</Switch>
				{/if}
			</div>

			<div class="flex flex-col gap-4">
				{#if mode === 'setup' || mode === 'write'}
					<ClearableInput
						bind:value={() => study.title, (title) => update({ ...study, title })}
						clearLabel="Clear the title"
						placeholder="Name this study"
						aria-label="Study title"
						maxlength={80}
						class="h4"
					/>
				{:else}
					<h1 class="h3">{titleOf(study)}</h1>
				{/if}

				{#if mode === 'setup'}
					<section
						class="flex flex-col gap-3 card preset-filled-surface-100-900 p-4"
						aria-label="Position"
					>
						<h2 class="text-base font-semibold">Lay out the position</h2>
						<p class="text-sm text-muted">
							Free placement: move any piece anywhere, no rules. Drag pieces in from the trays and
							off the board to remove them. Castling is allowed where the king and rook haven’t
							moved.
						</p>
						{@render segments(
							'Side to move',
							setupTurn,
							[
								{ value: 'white', label: 'White to move' },
								{ value: 'black', label: 'Black to move' }
							],
							(v) => (setupTurn = v)
						)}
						<div class="flex flex-wrap gap-2">
							<button
								type="button"
								class="btn preset-tonal btn-sm"
								onclick={() => (layout = START_FEN.split(' ')[0])}
								><RotateCcw class="size-4" /> Start position</button
							>
							<button
								type="button"
								class="btn preset-tonal btn-sm"
								onclick={() => (layout = EMPTY_BOARD)}><Trash2 class="size-4" /> Clear board</button
							>
						</div>
						{#if problem}
							<p class="text-sm text-tint-error" role="alert">{problem}</p>
						{/if}
						<button
							type="button"
							class="btn self-start preset-accent"
							disabled={Boolean(problem)}
							onclick={usePosition}
						>
							<Check class="size-4" />
							{unchanged ? 'Start writing' : 'Use this position'}
						</button>
						{#if study.moves.length && !unchanged}
							<p class="text-xs text-muted">
								A new position starts a fresh line: the {study.moves.length} moves recorded so far go.
							</p>
						{/if}
					</section>

					<section
						class="flex flex-col gap-2 card preset-filled-surface-100-900 p-4"
						aria-label="Paste a position"
					>
						<label for="study-source" class="text-base font-semibold">Or paste a FEN or PGN</label>
						<ClearableTextarea
							id="study-source"
							clearLabel="Clear the FEN or PGN"
							placeholder="A PGN brings its moves, and its comments become notes"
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
							onclick={importSource}><Upload class="size-4" /> Load</button
						>
					</section>
				{:else if mode === 'write'}
					<section
						class="flex flex-col gap-3 card preset-filled-surface-100-900 p-4"
						aria-label="Note"
					>
						<label for="study-note" class="text-base font-semibold">
							{step === 0
								? 'Note on the starting position'
								: `Note after ${label(step - 1) || `${moveNumber(study.start, step - 1).number}…`} ${study.moves[step - 1].san}`}
						</label>
						<NoteEditor
							id="study-note"
							placeholder={step === 0
								? 'What’s going on here? What’s the plan?'
								: 'Why this move? What does it threaten, what does it stop?'}
							value={note}
							move={step ? study.moves[step - 1].san : undefined}
							onchange={(text) => setNote(text)}
						/>
						<p class="text-xs text-muted">
							Moves follow the rules, as in a game: play either side to add one. To move pieces
							anywhere, use Set up. Saved as you type.
						</p>
					</section>

					<section
						class="flex flex-col gap-3 card preset-filled-surface-100-900 p-4"
						aria-label="The line"
					>
						{@render moveList(step, true)}
						{#if dropped}
							<p class="flex flex-wrap items-center gap-2 text-sm" role="status">
								Removed {dropped.moves.length}
								{dropped.moves.length === 1 ? 'move' : 'moves'}.
								<button type="button" class="btn preset-tonal btn-sm" onclick={undoDrop}
									><Undo2 class="size-4" /> Undo</button
								>
							</p>
						{:else if step < study.moves.length}
							<button
								type="button"
								class="btn self-start preset-tonal btn-sm"
								onclick={deleteFromHere}><Trash2 class="size-4" /> Delete moves from here</button
							>
						{/if}
					</section>
				{:else if mode === 'play'}
					<section
						class="flex min-h-32 flex-col gap-2 card preset-filled-surface-100-900 p-5"
						aria-live="polite"
						aria-label="Note"
					>
						<p class="text-xs font-semibold tracking-wide text-muted uppercase">
							{step === 0
								? 'Start'
								: `${label(step - 1) || `${moveNumber(study.start, step - 1).number}…`} ${study.moves[step - 1].san}`}
						</p>
						{#if note.trim()}
							<!-- Each step's note eases in as you step to it -->
							{#key step}
								<div in:rise={{ y: 8 }}><NoteText {note} class="text-lg" /></div>
							{/key}
						{:else}
							<p class="text-muted">No note here.</p>
						{/if}
					</section>
					<section class="flex flex-col gap-3 card preset-filled-surface-100-900 p-4">
						{@render moveList(step, true)}
						<p class="text-xs text-muted">← and → step through.</p>
					</section>
					{#if !study.moves.length && !study.startNote.trim()}
						<button
							type="button"
							class="btn self-start preset-accent"
							onclick={() => setMode('write')}>Start writing</button
						>
					{/if}
				{:else if mode === 'quiz'}
					{@render segments(
						'Your side',
						quizSide,
						[
							{ value: 'white', label: 'I play White' },
							{ value: 'black', label: 'I play Black' }
						],
						resetQuiz
					)}
					{#if !myMoves.length}
						<div class="flex flex-col items-start gap-3 card preset-filled-surface-100-900 p-5">
							<p>
								The study has no {quizSide === 'white' ? 'White' : 'Black'} moves to find yet.
							</p>
							<button type="button" class="btn preset-tonal" onclick={() => setMode('write')}
								>Write some moves</button
							>
						</div>
					{:else if quizDone}
						<section
							class="flex flex-col items-start gap-3 card preset-filled-surface-100-900 p-5"
							aria-live="polite"
						>
							<h2 class="h4">Done</h2>
							<p>
								<strong class="text-2xl tabular-nums">{firstTry} / {myMoves.length}</strong>
								<span class="text-muted">found first try</span>
							</p>
							{#if lastNote.trim()}<NoteText note={lastNote} />{/if}
							<button type="button" class="btn preset-accent" onclick={() => resetQuiz()}
								><RotateCcw class="size-4" /> Again</button
							>
						</section>
					{:else}
						<section
							class="flex flex-col gap-3 card preset-filled-surface-100-900 p-5"
							aria-live="polite"
						>
							<!-- Each wrong try shakes it again ({#key} on the board's revision) -->
							{#key revision}
								<p class="font-semibold {wrong ? 'shake text-tint-error' : ''}">
									{#if yourMove}
										{wrong
											? 'Not the move in your notes. Try again.'
											: 'Your move: what did you write?'}
									{:else}
										<span class="text-muted">The other side is moving…</span>
									{/if}
								</p>
							{/key}
							{#if showHint && noteAt(study, quizStep).trim()}
								<NoteText note={noteAt(study, quizStep)} />
							{:else if lastNote.trim()}
								<NoteText note={lastNote} class="text-muted" />
							{/if}
							{#if yourMove}
								<div class="flex flex-wrap gap-2">
									{#if noteAt(study, quizStep).trim() && !showHint}
										<button
											type="button"
											class="btn preset-tonal btn-sm"
											onclick={() => (showHint = true)}
											><Lightbulb class="size-4" /> Show the note</button
										>
									{/if}
									<button
										type="button"
										class="btn preset-tonal btn-sm"
										disabled={showMove}
										onclick={() => {
											showMove = true;
											if (!missedHere) missed += 1;
											missedHere = true;
										}}><Eye class="size-4" /> Show me</button
									>
								</div>
							{/if}
							<p class="text-xs text-muted tabular-nums">
								{firstTry} found first try · {missed} missed
							</p>
						</section>
					{/if}
				{/if}

				{#if mode !== 'quiz'}
					<section
						class="flex flex-col gap-3 card preset-filled-surface-100-900 p-4"
						aria-label="FEN and PGN"
					>
						{#if mode === 'setup'}
							<h2 class="text-sm font-semibold">FEN</h2>
						{:else}
							{@render segments(
								'Format',
								format,
								[
									{ value: 'pgn', label: 'PGN, notes as comments' },
									{ value: 'fen', label: 'FEN of this step' }
								],
								(v) => (format = v)
							)}
						{/if}
						<pre
							class="max-h-48 overflow-auto rounded-base preset-filled-surface-50-950 p-3 font-mono text-xs break-words whitespace-pre-wrap select-all"
							data-testid="notation">{notation}</pre>
						<button type="button" class="btn self-start preset-tonal btn-sm" onclick={copyNotation}>
							{#if copied}<Check class="size-4" /> Copied{:else}<Copy class="size-4" /> Copy {mode ===
									'setup' || format === 'fen'
									? 'FEN'
									: 'PGN'}{/if}
						</button>
					</section>
				{/if}
				{#if mode === 'play' || mode === 'write'}
					<button
						type="button"
						class="btn self-start btn-sm hover:preset-tonal"
						onclick={() => (confirmDelete = true)}><Trash2 class="size-4" /> Delete study</button
					>
				{/if}
			</div>
		</div>
	{/if}
</main>

<Dialog open={confirmDelete} onOpenChange={(d) => (confirmDelete = d.open)}>
	<Portal>
		<Dialog.Backdrop class="fixed inset-0 z-50 bg-surface-50-950/60 backdrop-blur-xs" />
		<Dialog.Positioner class="fixed inset-0 z-50 flex items-center justify-center p-4">
			<Dialog.Content
				class="flex w-full max-w-sm flex-col gap-4 card preset-filled-surface-100-900 p-6 shadow-2xl"
			>
				<Dialog.Title class="h4">Delete “{study ? titleOf(study) : ''}”?</Dialog.Title>
				<Dialog.Description class="text-muted">
					Its position, moves and notes go, on every device. This can’t be undone.
				</Dialog.Description>
				<div class="flex justify-end gap-2">
					<Dialog.CloseTrigger class="btn preset-tonal">Keep it</Dialog.CloseTrigger>
					<button type="button" class="btn preset-danger" onclick={deleteStudy}>Delete</button>
				</div>
			</Dialog.Content>
		</Dialog.Positioner>
	</Portal>
</Dialog>
