<script lang="ts">
	import { onMount } from 'svelte';
	import { Chessground } from 'chessground';
	import type { Api } from 'chessground/api';
	import type { Config } from 'chessground/config';
	import type { DrawShape } from 'chessground/draw';
	import type { Key } from 'chessground/types';
	import { Chess, type Square } from 'chess.js';
	import type { Color } from '$lib/games';
	import { motionReduced, preferences } from '$lib/preferences.svelte';
	import { haptic } from '$lib/haptics';
	import { MARK_COLORS, formatMark, parseMark, type MarkColor } from '$lib/marks';
	import { play } from '$lib/sound.svelte';

	// A chess board (Lichess's open-source chessground). Shows `fen`; when `movable` is a color,
	// that side can drag or click a legal move, reported through `onmove` as UCI ("e2e4", "e7e8q").
	// The parent decides what happens next by passing a new fen. `onselect` reports any square
	// tapped, piece or not (the board vision drill), and `coordinates` can hide the a-h / 1-8.
	let {
		fen,
		orientation = 'white',
		movable,
		lastMove,
		arrows = [],
		marks = [],
		onmarks,
		onmove,
		onselect,
		coordinates = preferences.coordinates,
		dests = true,
		revision = 0,
		class: className = ''
	}: {
		fen: string;
		orientation?: Color;
		movable?: Color;
		/** Squares to highlight as the last move, like ["e2", "e4"] */
		lastMove?: [string, string];
		/** Arrows: green for good moves, red for mistakes. from = to draws a circle. */
		arrows?: { from: string; to: string; color: MarkColor }[];
		/** Arrows and circles drawn on the board ($lib/marks.ts), shown under `arrows` */
		marks?: string[];
		/** Set to let the player draw (right-click drag on a computer); gets the new marks */
		onmarks?: (marks: string[]) => void;
		onmove?: (uci: string) => void;
		/** Any square tapped, like "e4" */
		onselect?: (square: string) => void;
		/** Show the file letters and rank numbers along the edges (default: the profile's setting) */
		coordinates?: boolean;
		/** Dots on the squares the picked piece can move to */
		dests?: boolean;
		/** Bump to redraw from `fen` even when it hasn't changed (e.g. to take back a wrong move) */
		revision?: number;
		class?: string;
	} = $props();

	let element: HTMLDivElement;
	let board: Api | undefined;

	/** Legal moves from each square, for the side to move */
	function destinations(chess: Chess) {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- handed to chessground, not state
		const dests = new Map<Key, Key[]>();
		for (const move of chess.moves({ verbose: true })) {
			dests.set(move.from as Key, [...(dests.get(move.from as Key) ?? []), move.to as Key]);
		}
		return dests;
	}

	// Chessground wipes the drawing on a plain click on an empty square, even with eraseOnClick
	// off. Only drawing presses (right button or a modifier key) may change it.
	let drawPress = false;

	function config(): Config {
		let chess: Chess | undefined;
		try {
			chess = new Chess(fen);
		} catch {
			chess = undefined;
		}
		const turn = chess?.turn() === 'b' ? 'black' : 'white';
		const canMove = Boolean(chess && movable && movable === turn);
		const drawn: DrawShape[] = marks.map(parseMark).map((mark) => ({
			orig: mark.from as Key,
			dest: mark.to === mark.from ? undefined : (mark.to as Key),
			brush: mark.color
		}));
		const shapes: DrawShape[] = arrows.map((arrow) => ({
			orig: arrow.from as Key,
			// Same square at both ends: a circle instead of an arrow
			dest: arrow.to === arrow.from ? undefined : (arrow.to as Key),
			brush: arrow.color
		}));
		return {
			fen,
			orientation,
			turnColor: turn,
			check: chess?.inCheck() ? turn : false,
			lastMove: lastMove as Key[] | undefined,
			viewOnly: false,
			coordinates,
			animation: { enabled: !motionReduced(), duration: 180 },
			highlight: { lastMove: true, check: true },
			premovable: { enabled: false },
			draggable: { enabled: canMove, showGhost: true },
			selectable: { enabled: canMove },
			movable: {
				free: false,
				color: canMove ? movable : undefined,
				dests: canMove && chess ? destinations(chess) : new Map(),
				showDests: dests,
				events: {
					after: (orig, dest) => {
						// A tick under the finger as the piece lands
						haptic();
						// Pawns reaching the last rank become queens
						const piece = chess?.get(orig as Square);
						const lastRank = dest[1] === '8' || dest[1] === '1';
						onmove?.(`${orig}${dest}${piece?.type === 'p' && lastRank ? 'q' : ''}`);
					}
				}
			},
			drawable: {
				enabled: Boolean(onmarks),
				visible: true,
				// A plain click must not wipe the drawing: it moves pieces or draws by tapping
				eraseOnClick: false,
				shapes: drawn,
				autoShapes: shapes,
				onChange: (next) => {
					if (!drawPress) {
						board?.set({ drawable: { shapes: drawn } });
						return;
					}
					onmarks?.(
						next.map((shape) =>
							formatMark({
								from: shape.orig,
								to: shape.dest ?? shape.orig,
								color: (MARK_COLORS as string[]).includes(shape.brush ?? '')
									? (shape.brush as MarkColor)
									: 'green'
							})
						)
					);
				}
			},
			events: { select: (key) => onselect?.(key) }
		};
	}

	onMount(() => {
		board = Chessground(element, config());
		// Redraw when the board changes size (window resize, layout shifts)
		const observer = new ResizeObserver(() => board?.redrawAll());
		observer.observe(element);
		return () => {
			observer.disconnect();
			board?.destroy();
		};
	});

	// A knock each time a move is shown (yours, an engine's or the book's reply, stepping through a
	// line), two for a capture. Not on the first position, a reset or a redraw of the same one.
	let shownMove = '';
	let shownBoard = '';
	$effect(() => {
		const placement = fen.split(' ')[0];
		const move = lastMove?.join('') ?? '';
		if (shownBoard && move && placement !== shownBoard && move !== shownMove) {
			const pieces = (b: string) => b.replace(/[^a-z]/gi, '').length;
			play.move(pieces(placement) < pieces(shownBoard));
		}
		shownBoard = placement;
		shownMove = move;
	});

	// Push every prop change to the board
	$effect(() => {
		void revision;
		const next = config();
		board?.set(next);
	});
</script>

<!-- chessground caches where the board is and only re-measures on resize or scroll, so when
     something above it appears (a drill's timer) taps land a square off. Re-measure on every press,
     before chessground reads it -->
<div
	data-board
	data-own-drag={movable || onmarks || onselect ? '' : undefined}
	class="aspect-square w-full {className}"
	onpointerdowncapture={(e) => {
		board?.state.dom.bounds.clear();
		drawPress = e.button === 2 || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey;
	}}
>
	<div bind:this={element} class="size-full"></div>
</div>
