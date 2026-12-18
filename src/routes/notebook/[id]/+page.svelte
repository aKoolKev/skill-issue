<script lang="ts">
	import { onDestroy, onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { Dialog, Menu, Portal, SegmentedControl, Switch } from '@skeletonlabs/skeleton-svelte';
	import {
		ArrowLeft,
		Check,
		ChevronFirst,
		ChevronLast,
		ChevronLeft,
		ChevronRight,
		Copy,
		Eye,
		EllipsisVertical,
		Eraser,
		FlipVertical2,
		GitBranch,
		Lightbulb,
		Pencil,
		RotateCcw,
		Trash2,
		Star,
		StickyNote,
		CalendarClock,
		Tag,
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
	import EvalBar from '$lib/components/EvalBar.svelte';
	import EvalToggle from '$lib/components/EvalToggle.svelte';
	import type { Score } from '$lib/engine';
	import { MARK_COLORS, toggleMark, type MarkColor } from '$lib/marks';
	import Spinner from '$lib/components/Spinner.svelte';
	import { notebook } from '$lib/notebook.svelte';
	import { readLocal, writeLocal } from '$lib/storage';
	import {
		EMPTY_BOARD,
		START_FEN,
		importText,
		moveNumber,
		nextReview,
		positionProblem,
		reviewStudy,
		positions,
		sameMove,
		setupFen,
		studyPgn,
		titleOf,
		turnOf,
		type NoteMove,
		type Side,
		type Study
	} from '$lib/notebook';
	import {
		branchesAt,
		countMoves,
		deleteFrom,
		lineOf,
		marksOn,
		withMarksOn,
		noteOn,
		playOn,
		promote,
		branchStart,
		withBranchLabel,
		within,
		withNoteOn,
		type LinePath
	} from '$lib/noteTree';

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
	// The line on the board: the main line, or the branches picked at each fork ($lib/noteTree.ts)
	let path = $state<LinePath>([]);
	const line = $derived(study ? lineOf(study.moves, path) : []);
	const steps = $derived(study ? positions({ start: study.start, moves: line }) : []);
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
	/** Stockfish's bar beside the board, in Write and Play through (not the quiz: it'd give it away) */
	let showEval = $state(readLocal<boolean>('eval-bar', false));
	let evalWhite = $state<Score | null>(null);
	let evalThinking = $state(false);
	const evalHere = $derived(showEval && (mode === 'write' || mode === 'play'));

	// "Review" links from the Notebook list open the quiz straight away (?quiz)
	let quizLink = page.url.searchParams.has('quiz');
	$effect(() => {
		if (!quizLink || !study) return;
		quizLink = false;
		quizSide = study.orientation;
		setMode('quiz');
	});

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
		if (next === 'play') {
			step = 0;
			path = [];
		}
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
		path = [];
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
		path = [];
		mode = read.moves.length ? 'play' : 'write';
	}

	// ── Write ───────────────────────────────────────────────────────────
	/** The study before the last delete, so it can be put back */
	let undo = $state<{ study: Study; path: LinePath; step: number; count: number } | null>(null);

	/** A move on the board: follows a noted move, adds to the line, or starts a branch */
	function record(uci: string) {
		if (!study || !steps[step]) return;
		const played = playOn(study, path, step, steps[step].fen, uci);
		if (!played) {
			revision += 1;
			return;
		}
		const replaced = line[step];
		if (played.study !== study) update(played.study);
		const made = lineOf(played.study.moves, played.path)[step];
		branchMade =
			played.study !== study && replaced && made
				? `New branch: ${made.san}. Your line with ${replaced.san} is still there.`
				: '';
		path = played.path;
		step += 1;
		undo = null;
		menuNote = '';
	}

	function deleteFromHere() {
		if (!study || step >= line.length) return;
		const cut = deleteFrom(study, path, step);
		undo = {
			study,
			path,
			step,
			count: countMoves(study.moves) - countMoves(cut.study.moves)
		};
		update(cut.study);
		path = cut.path;
	}

	function undoDelete() {
		if (!undo) return;
		update({ ...undo.study, updated: Date.now() });
		path = undo.path;
		step = undo.step;
		undo = null;
	}

	// ── The move menu: right-click or long-press a move in the list (Write) ──
	let moveMenuOpen = $state(false);
	/** What the last menu action did, e.g. "Copied the position after Nf3." */
	let menuNote = $state('');
	let moveTarget = $state<{ base: LinePath; at: number; san: string } | null>(null);
	/** Which move the press is on, read from its chip, before the menu opens */
	function pickTarget(event: Event) {
		const chip = (event.target as HTMLElement).closest<HTMLElement>('[data-move]');
		moveTarget = chip?.dataset.move ? JSON.parse(chip.dataset.move) : null;
	}
	async function moveAction(action: string) {
		const t = moveTarget;
		if (!study || !t) return;
		menuNote = '';
		if (action === 'note') {
			jump(t.base, t.at + 1);
			await tick();
			document.getElementById('study-note')?.focus();
		} else if (action === 'branch') {
			jump(t.base, t.at);
			branchMade = '';
			menuNote = `Now play another move instead of ${t.san} on the board.`;
		} else if (action === 'name' || action === 'main') {
			branchAction(action, t.base, lineOf(study.moves, t.base)[branchStart(t.base)]?.label ?? '');
		} else if (action === 'copy') {
			jump(t.base, t.at + 1);
			await tick();
			const fen = steps[step]?.fen;
			try {
				if (fen) await navigator.clipboard.writeText(fen);
				menuNote = `Copied the position after ${t.san}.`;
			} catch {
				format = 'fen';
				menuNote = 'Couldn’t copy: the position’s FEN is in the box below.';
			}
		} else if (action === 'delete') {
			jump(t.base, t.at);
			deleteFromHere();
		}
	}

	/** The name of the line on the board: the last named branch it takes */
	const lineName = $derived.by(() => {
		if (!study) return '';
		let name = '';
		let seq = study.moves;
		for (const [at, v] of path) {
			const next = seq[at]?.variations?.[v];
			if (!next) break;
			if (next[0].label) name = next[0].label;
			seq = next;
		}
		return name;
	});

	// ── Lines in the move list: name, promote or delete one from its own menu ──
	let naming = $state<string | null>(null);
	let nameDraft = $state('');
	function renameBranch(fork: LinePath, label: string) {
		if (!study) return;
		update(withBranchLabel(study, fork, label));
		naming = null;
	}
	function branchAction(action: string, fork: LinePath, label: string) {
		if (!study) return;
		if (action === 'name') {
			nameDraft = label;
			naming = JSON.stringify(fork);
		} else if (action === 'main') {
			const p = promote(study, fork, branchStart(fork));
			update(p.study);
			path = p.path;
		} else if (action === 'delete') {
			const start = branchStart(fork);
			const cut = deleteFrom(study, fork, start);
			undo = {
				study,
				path,
				step,
				count: countMoves(study.moves) - countMoves(cut.study.moves)
			};
			update(cut.study);
			// Standing in the deleted line: step back to where it branched off
			if (within(path, fork)) {
				path = fork.slice(0, -1);
				step = Math.min(step, start);
			}
		}
	}

	/** The branch this line takes at the current fork becomes the main line */
	function makeMain() {
		if (!study || !forkStep) return;
		const p = promote(study, path, forkStep - 1);
		update(p.study);
		path = p.path;
	}

	// ── Drawing: arrows and circles saved on each position ($lib/marks.ts) ──
	// Right-click and drag draws on a computer any time in Write; Draw (for touch) makes taps
	// draw: two squares for an arrow, the same square twice for a circle
	let tool = $state<'move' | 'draw'>('move');
	let drawColor = $state<MarkColor>(readLocal<MarkColor>('notebook-draw-color', 'green'));
	let drawFrom = $state<string | null>(null);
	const marks = $derived(study ? marksOn(study, path, step) : []);
	const setMarks = (next: string[]) => study && update(withMarksOn(study, path, step, next));
	function pickColor(color: MarkColor) {
		drawColor = color;
		writeLocal('notebook-draw-color', color);
	}
	function drawTap(square: string) {
		if (!drawFrom) {
			drawFrom = square;
			return;
		}
		setMarks(toggleMark(marks, { from: drawFrom, to: square, color: drawColor }));
		drawFrom = null;
	}
	$effect(() => {
		void step;
		void path;
		drawFrom = null;
	});
	// The board's own pen colors (layout.css), not the theme's: the swatch shows what gets drawn
	const SWATCH: Record<MarkColor, string> = {
		green: 'bg-(--brush-green)',
		red: 'bg-(--brush-red)',
		blue: 'bg-(--brush-blue)',
		yellow: 'bg-(--brush-yellow)'
	};

	/** Said once after a move starts a new branch, so it's clear the old line is still there */
	let branchMade = $state('');

	const note = $derived(study ? noteOn(study, path, step) : '');
	const setNote = (text: string) => study && update(withNoteOn(study, path, step, text));

	/** The moves noted from this position, when there's more than one: the forks to pick from */
	const forks = $derived(study ? branchesAt(study.moves, path, step) : []);
	/** The last step where this line left the main line (a branch's first move), if it did */
	const forkStep = $derived.by(() => {
		if (!study || !path.length) return 0;
		let offset = 0;
		for (const [at] of path) offset += at;
		return offset + 1;
	});
	function takeBranch(to: LinePath) {
		path = to;
		step += 1;
		undo = null;
	}

	// ── Step controls (Write and Play through) ──────────────────────────
	const go = (to: number) => {
		step = Math.max(0, Math.min(last, to));
		undo = null;
		branchMade = '';
	};
	/** Jumps to a move in the move tree: that move's line, at that move */
	const jump = (to: LinePath, at: number) => {
		path = to;
		step = at;
		undo = null;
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

	// The quiz walks the study's branches: any move you noted counts, and the other side picks
	// one of the replies you noted at random, so each run can take a different branch
	let quizPath = $state<LinePath>([]);
	let asked = $state(0);
	const quizLine = $derived(study ? lineOf(study.moves, quizPath) : []);
	const quizSteps = $derived(study ? positions({ start: study.start, moves: quizLine }) : []);
	const hasBranches = $derived(Boolean(study?.moves.some((m) => m.variations?.length)));
	const mainSteps = $derived(study ? positions(study) : []);
	const myMoves = $derived(
		study ? study.moves.filter((_, i) => turnOf(mainSteps[i]?.fen ?? START_FEN) === quizSide) : []
	);
	const quizDone = $derived(Boolean(study) && quizStep >= quizLine.length);
	const quizTurn = $derived(turnOf(quizSteps[quizStep]?.fen ?? START_FEN));
	const yourMove = $derived(!quizDone && quizTurn === quizSide);
	const expected = $derived(quizLine[quizStep]);

	// A finished run sets when the study comes back (spaced repetition, $lib/notebook.ts)
	let reviewed = $state(false);
	$effect(() => {
		if (mode !== 'quiz' || !quizDone || reviewed || !asked || !study) return;
		reviewed = true;
		notebook.setReview(study.id, reviewStudy(study.review, firstTry, asked));
	});

	function resetQuiz(side = quizSide) {
		clearTimeout(replyTimer);
		reviewed = false;
		quizSide = side;
		quizStep = 0;
		quizPath = [];
		missed = 0;
		firstTry = 0;
		asked = 0;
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

	/** The other side plays one of the study's moves here, after a moment */
	function reply() {
		clearTimeout(replyTimer);
		replyTimer = setTimeout(() => {
			if (mode !== 'quiz' || quizDone || yourMove || !study) return;
			const options = branchesAt(study.moves, quizPath, quizStep);
			const pick = options[Math.floor(Math.random() * options.length)];
			if (pick) quizPath = pick.path;
			quizStep += 1;
			clearTry();
			reply();
		}, 550);
	}

	function answer(uci: string) {
		if (!expected || !study) return;
		const found = branchesAt(study.moves, quizPath, quizStep).find((b) => sameMove(uci, b.uci));
		if (found) {
			if (!missedHere && !showMove) firstTry += 1;
			asked += 1;
			quizPath = found.path;
			quizStep += 1;
			// The last move of the line is a little win; any other right move a tick
			buzz(quizStep >= quizLine.length ? 'win' : 'right');
			lastNote = noteOn(study, quizPath, quizStep);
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
	const position = $derived(
		mode === 'quiz'
			? quizSteps[Math.min(quizStep, quizSteps.length - 1)]
			: steps[Math.min(step, last)]
	);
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

<!-- The moves as a tree: the main line in a row, each branch indented under the move it
     replaces, in brackets like a book. Tap any move to go there. -->
{#snippet moveList()}
	{#if study?.moves.length}
		{#if mode === 'write'}
			<!-- Right-click or long-press any move for what you can do with it -->
			<Menu
				open={moveMenuOpen}
				onOpenChange={(d) => (moveMenuOpen = d.open && moveTarget !== null)}
				onSelect={(d) => moveAction(d.value)}
			>
				<Menu.ContextTrigger>
					{#snippet element(attributes)}
						<div
							{...attributes as Record<string, unknown>}
							class="flex flex-wrap items-center gap-x-1 gap-y-1.5 text-sm [-webkit-touch-callout:none]"
							role="list"
							aria-label="Moves"
							oncontextmenucapture={pickTarget}
							onpointerdowncapture={pickTarget}
						>
							{@render branch(study.moves, [], 0)}
						</div>
					{/snippet}
				</Menu.ContextTrigger>
				<Portal>
					<Menu.Positioner class="z-50!">
						<Menu.Content class="card preset-filled-surface-100-900 p-1 shadow-xl">
							{#if moveTarget}
								<p class="px-2 py-1 font-mono text-xs font-semibold text-muted">
									{moveTarget.san}
								</p>
								<Menu.Item
									value="note"
									class="flex w-full items-center justify-start gap-2 px-2 py-1.5 text-left"
								>
									<StickyNote class="size-4" /><Menu.ItemText>Write a note on it</Menu.ItemText>
								</Menu.Item>
								<Menu.Item
									value="branch"
									class="flex w-full items-center justify-start gap-2 px-2 py-1.5 text-left"
								>
									<GitBranch class="size-4" /><Menu.ItemText
										>Play another move instead</Menu.ItemText
									>
								</Menu.Item>
								{#if moveTarget.base.length}
									<Menu.Item
										value="name"
										class="flex w-full items-center justify-start gap-2 px-2 py-1.5 text-left"
									>
										<Tag class="size-4" /><Menu.ItemText>Name this line</Menu.ItemText>
									</Menu.Item>
									<Menu.Item
										value="main"
										class="flex w-full items-center justify-start gap-2 px-2 py-1.5 text-left"
									>
										<Star class="size-4" /><Menu.ItemText>Make it the main line</Menu.ItemText>
									</Menu.Item>
								{/if}
								<Menu.Item
									value="copy"
									class="flex w-full items-center justify-start gap-2 px-2 py-1.5 text-left"
								>
									<Copy class="size-4" /><Menu.ItemText>Copy the position (FEN)</Menu.ItemText>
								</Menu.Item>
								<Menu.Item
									value="delete"
									class="flex w-full items-center justify-start gap-2 px-2 py-1.5 text-left text-danger"
								>
									<Trash2 class="size-4" /><Menu.ItemText>Delete from this move on</Menu.ItemText>
								</Menu.Item>
							{/if}
						</Menu.Content>
					</Menu.Positioner>
				</Portal>
			</Menu>
		{:else}
			<div
				class="flex flex-wrap items-center gap-x-1 gap-y-1.5 text-sm"
				role="list"
				aria-label="Moves"
			>
				{@render branch(study.moves, [], 0)}
			</div>
		{/if}
		{#if mode === 'write' && menuNote}
			<p class="text-sm" role="status">{menuNote}</p>
		{/if}
		{#if mode === 'write'}
			<p class="text-xs text-muted">
				Tap a move to go there. Right-click it, or press and hold on a phone, for more: a note,
				another move instead, delete.
			</p>
		{:else if hasBranches}
			<p class="text-xs text-muted">Indented lines are branches. Tap a move to follow it.</p>
		{/if}
	{:else}
		<p class="text-sm text-muted">No moves yet.</p>
	{/if}
{/snippet}

{#snippet branch(moves: NoteMove[], base: LinePath, ply: number)}
	{#each moves as move, i (i)}
		{@const at = ply + i}
		{@const current = line[step - 1] === move}
		{@const number = study ? moveNumber(study.start, at) : null}
		<span class="flex items-center gap-1" role="listitem">
			{#if number && (number.white || i === 0 || moves[i - 1]?.variations?.length || moves[i - 1]?.note.trim())}
				<span class="text-muted tabular-nums">{number.number}{number.white ? '.' : '…'}</span>
			{/if}
			<button
				type="button"
				class="chip font-mono {current
					? 'preset-accent'
					: base.length
						? 'hover:preset-tonal'
						: 'preset-tonal'} {move.note.trim() ? 'underline decoration-dotted' : ''}"
				aria-current={current ? 'step' : undefined}
				title={move.note.trim() ? 'Has a note' : undefined}
				data-move={JSON.stringify({ base, at, san: move.san })}
				onclick={() => jump(base, at + 1)}>{move.san}</button
			>
		</span>
		{#each move.variations ?? [] as variation, v (v)}
			{@const fork = [...base, [i, v]] as LinePath}
			{@const key = JSON.stringify(fork)}
			<div
				class="my-0.5 flex basis-full flex-col gap-1 border-l-2 pl-2 text-[0.8125rem] {within(
					path,
					fork
				)
					? 'border-primary-500'
					: 'border-primary-500/30'}"
				role="group"
				aria-label={variation[0].label ? `Line: ${variation[0].label}` : 'Branch'}
			>
				<!-- The line's name and its menu: name it, make it the main line, delete it -->
				<div class="flex items-center gap-1">
					{#if naming === key}
						<form
							class="flex flex-1 items-center gap-1"
							onsubmit={(e) => {
								e.preventDefault();
								renameBranch(fork, nameDraft);
							}}
						>
							<ClearableInput
								class="flex-1"
								inputClass="input-sm"
								aria-label="Name of this line"
								placeholder="e.g. Najdorf, If they take"
								clearLabel="Clear the name"
								maxlength={40}
								bind:value={nameDraft}
							/>
							<button type="submit" class="btn preset-tonal btn-sm">Save</button>
							<button
								type="button"
								class="btn btn-sm hover:preset-tonal"
								onclick={() => (naming = null)}>Cancel</button
							>
						</form>
					{:else}
						{#if variation[0].label}
							<span class="badge preset-accent-soft font-semibold">{variation[0].label}</span>
						{/if}
						{#if mode === 'write'}
							<Menu onSelect={(d) => branchAction(d.value, fork, variation[0].label ?? '')}>
								<Menu.Trigger
									class="btn-icon btn-icon-sm hover:preset-tonal"
									aria-label="Line options: {variation[0].label ||
										`the branch with ${variation[0].san}`}"
									title="Name, promote or delete this line"
								>
									<EllipsisVertical class="size-4" />
								</Menu.Trigger>
								<Portal>
									<Menu.Positioner class="z-50!">
										<Menu.Content class="card preset-filled-surface-100-900 p-1 shadow-xl">
											<Menu.Item
												value="name"
												class="flex w-full items-center justify-start gap-2 px-2 py-1.5 text-left"
											>
												<Tag class="size-4" /><Menu.ItemText>
													{variation[0].label ? 'Rename this line' : 'Name this line'}
												</Menu.ItemText>
											</Menu.Item>
											<Menu.Item
												value="main"
												class="flex w-full items-center justify-start gap-2 px-2 py-1.5 text-left"
											>
												<Star class="size-4" /><Menu.ItemText>Make it the main line</Menu.ItemText>
											</Menu.Item>
											<Menu.Item
												value="delete"
												class="flex w-full items-center justify-start gap-2 px-2 py-1.5 text-left text-danger"
											>
												<Trash2 class="size-4" /><Menu.ItemText>Delete this line</Menu.ItemText>
											</Menu.Item>
										</Menu.Content>
									</Menu.Positioner>
								</Portal>
							</Menu>
						{/if}
					{/if}
				</div>
				<div class="flex flex-wrap items-center gap-x-1 gap-y-1" role="list">
					{@render branch(variation, fork, at)}
				</div>
			</div>
		{/each}
	{/each}
{/snippet}

<!-- When more than one move was noted from here: pick which one to follow -->
{#snippet forkPicker()}
	{#if forks.length > 1}
		<div class="flex flex-wrap items-center gap-2" role="group" aria-label="Moves noted from here">
			<span class="flex items-center gap-1 text-sm text-muted">
				<GitBranch class="size-4" aria-hidden="true" /> Next:
			</span>
			{#each forks as fork (fork.uci)}
				{@const taken = line[step]?.uci === fork.uci}
				<button
					type="button"
					class="chip font-mono {taken ? 'preset-accent' : 'preset-tonal'}"
					aria-pressed={taken}
					onclick={() => takeBranch(taken ? path : fork.path)}
					>{fork.san}{#if fork.main}<span class="sr-only"> (main line)</span>{/if}</button
				>
			{/each}
		</div>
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
					<div class="flex items-stretch gap-2">
						{#if evalHere}
							<EvalBar
								fen={position.fen}
								orientation={study.orientation}
								bind:white={evalWhite}
								bind:thinking={evalThinking}
							/>
						{/if}
						<div class="min-w-0 flex-1">
							<Board
								fen={position.fen}
								orientation={study.orientation}
								movable={mode === 'write' && tool === 'draw' ? undefined : movable}
								dests={showDests}
								lastMove={position.lastMove}
								arrows={drawFrom
									? [...arrows, { from: drawFrom, to: drawFrom, color: drawColor }]
									: arrows}
								marks={mode === 'write' || mode === 'play' ? marks : []}
								onmarks={mode === 'write' ? setMarks : undefined}
								onselect={mode === 'write' && tool === 'draw' ? drawTap : undefined}
								{revision}
								onmove={mode === 'quiz' ? answer : record}
								class="overflow-hidden rounded-container"
							/>
						</div>
					</div>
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
				{#if mode === 'write'}
					<!-- Draw on the board: arrows and circles, saved on this position -->
					<div
						class="flex flex-wrap items-center gap-2"
						role="group"
						aria-label="Draw on the board"
					>
						<button
							type="button"
							class="btn btn-sm {tool === 'draw' ? 'preset-accent' : 'preset-tonal'}"
							aria-pressed={tool === 'draw'}
							onclick={() => {
								tool = tool === 'draw' ? 'move' : 'draw';
								drawFrom = null;
							}}><Pencil class="size-4" /> {tool === 'draw' ? 'Drawing' : 'Draw'}</button
						>
						<div class="flex items-center gap-1" role="radiogroup" aria-label="Pen colour">
							{#each MARK_COLORS as color (color)}
								<button
									type="button"
									role="radio"
									aria-checked={drawColor === color}
									aria-label={color}
									title={color}
									class="grid size-8 place-items-center rounded-full hover:preset-tonal"
									onclick={() => {
										pickColor(color);
										tool = 'draw';
									}}
								>
									<span
										class="size-4 rounded-full {SWATCH[color]} {drawColor === color
											? 'ring-2 ring-surface-950-50 ring-offset-2 ring-offset-surface-50-950'
											: ''}"
									></span>
								</button>
							{/each}
						</div>
						{#if marks.length}
							<button
								type="button"
								class="btn btn-sm hover:preset-tonal"
								onclick={() => setMarks([])}><Eraser class="size-4" /> Clear drawing</button
							>
						{/if}
					</div>
					<p class="text-xs text-muted">
						{#if tool === 'draw'}
							{drawFrom
								? `From ${drawFrom}: tap where the arrow goes, or ${drawFrom} again for a circle.`
								: 'Tap a square to start an arrow; tap it twice for a circle. Draw the same one again to erase it.'}
						{:else}
							Draw to add arrows and circles to this position. On a computer, right-click and drag
							any time.
						{/if}
					</p>
				{/if}
				{#if mode === 'write' || mode === 'play'}
					<EvalToggle
						bind:on={showEval}
						white={evalWhite}
						thinking={evalThinking}
						onchange={(on) => writeLocal('eval-bar', on)}
					/>
				{/if}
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
								A new position starts a fresh line: the {countMoves(study.moves)} moves recorded so far
								go.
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
								: `Note after ${label(step - 1) || `${moveNumber(study.start, step - 1).number}…`} ${line[step - 1].san}`}
						</label>
						<NoteEditor
							id="study-note"
							placeholder={step === 0
								? 'What’s going on here? What’s the plan?'
								: 'Why this move? What does it threaten, what does it stop?'}
							value={note}
							move={step ? line[step - 1].san : undefined}
							onchange={(text) => setNote(text)}
						/>
						<p class="text-xs text-muted">
							Moves follow the rules, as in a game: play either side to add one. Play a different
							move from any position to start a branch; the line you had stays. To move pieces
							anywhere, use Set up. Saved as you type.
						</p>
					</section>

					<section
						class="flex flex-col gap-3 card preset-filled-surface-100-900 p-4"
						aria-label="The line"
					>
						{@render moveList()}
						{#if branchMade}
							<p class="flex items-start gap-2 rounded-base preset-tonal p-3 text-sm" role="status">
								<GitBranch class="mt-0.5 size-4 shrink-0 text-accent-icon" aria-hidden="true" />
								{branchMade}
							</p>
						{:else if step < line.length && tool === 'move'}
							<p class="flex items-start gap-2 rounded-base preset-tonal p-3 text-sm">
								<GitBranch class="mt-0.5 size-4 shrink-0 text-accent-icon" aria-hidden="true" />
								<span>
									To add a branch (for either side), play a different move on the board here. The
									line with
									<strong class="font-mono">{line[step].san}</strong> stays as it is.
								</span>
							</p>
						{/if}
						{@render forkPicker()}
						{#if undo}
							<p class="flex flex-wrap items-center gap-2 text-sm" role="status">
								Removed {undo.count}
								{undo.count === 1 ? 'move' : 'moves'}.
								<button type="button" class="btn preset-tonal btn-sm" onclick={undoDelete}
									><Undo2 class="size-4" /> Undo</button
								>
							</p>
						{:else if step < line.length || path.length}
							<div class="flex flex-wrap gap-2">
								{#if path.length}
									<button type="button" class="btn preset-tonal btn-sm" onclick={makeMain}
										><Star class="size-4" /> Make this the main line</button
									>
								{/if}
								{#if step < line.length}
									<button type="button" class="btn preset-tonal btn-sm" onclick={deleteFromHere}
										><Trash2 class="size-4" />
										{forkStep === step + 1
											? 'Delete this branch'
											: 'Delete moves from here'}</button
									>
								{/if}
							</div>
						{/if}
					</section>
				{:else if mode === 'play'}
					<section
						class="flex min-h-32 flex-col gap-2 card preset-filled-surface-100-900 p-5"
						aria-live="polite"
						aria-label="Note"
					>
						<p class="flex flex-wrap items-center gap-2 font-mono text-sm font-semibold text-muted">
							{#if lineName}<span class="badge preset-accent-soft normal-case">{lineName}</span
								>{/if}
							{step === 0
								? 'Start'
								: `${label(step - 1) || `${moveNumber(study.start, step - 1).number}…`} ${line[step - 1].san}`}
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
						{@render forkPicker()}
						{@render moveList()}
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
					{#if hasBranches && myMoves.length}
						<p class="text-sm text-muted">
							<GitBranch class="inline size-4 align-[-2px]" aria-hidden="true" /> Any move you noted counts.
							The other side picks one of your noted replies at random, so go again to meet every branch.
						</p>
					{/if}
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
								<strong class="text-2xl tabular-nums">{firstTry} / {asked}</strong>
								<span class="text-muted">found first try</span>
							</p>
							{#if study.review}
								<p class="flex items-center gap-2 text-sm text-muted">
									<CalendarClock class="size-4" aria-hidden="true" />
									{nextReview(study.review.due)}
								</p>
							{/if}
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
							{#if showHint && noteOn(study, quizPath, quizStep).trim()}
								<NoteText note={noteOn(study, quizPath, quizStep)} />
							{:else if lastNote.trim()}
								<NoteText note={lastNote} class="text-muted" />
							{/if}
							{#if yourMove}
								<div class="flex flex-wrap gap-2">
									{#if noteOn(study, quizPath, quizStep).trim() && !showHint}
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
