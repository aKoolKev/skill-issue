<script lang="ts">
	import { onMount } from 'svelte';
	import { Chessground } from 'chessground';
	import type { Api } from 'chessground/api';
	import type { Key, Piece, Role } from 'chessground/types';
	import { Eraser, Hand } from '@lucide/svelte';
	import type { Side } from '$lib/notebook';
	import { motionReduced, preferences } from '$lib/preferences.svelte';
	import { haptic } from '$lib/haptics';
	import { play } from '$lib/sound.svelte';

	// A board to lay out by hand (the Notebook's set up). Drag pieces around, off the board to
	// remove them, or in from the trays above and below it. Tapping a tray piece picks it as a
	// brush: each square tapped then gets that piece. The eraser clears squares; the hand goes back
	// to moving. `board` is the piece layout (a FEN's first field), reported through `onchange`.
	let {
		board: layout,
		orientation = 'white',
		onchange
	}: {
		board: string;
		orientation?: Side;
		onchange: (board: string) => void;
	} = $props();

	const ROLES: Role[] = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'];
	type Tool = { color: Side; role: Role } | 'erase' | 'move';

	let element: HTMLDivElement;
	let cg: Api | undefined;
	let tool = $state<Tool>('move');

	const isPiece = (t: Tool): t is Piece => typeof t === 'object';
	const picked = (color: Side, role: Role) =>
		isPiece(tool) && tool.color === color && tool.role === role;

	function report() {
		const next = cg?.getFen();
		if (next && next !== layout) onchange(next);
	}

	/** A square tapped while a brush or the eraser is picked */
	function paint(key: Key) {
		if (!cg || tool === 'move') return;
		const piece = isPiece(tool) ? { ...tool } : undefined;
		cg.setPieces(new Map([[key, piece]]));
		cg.selectSquare(null);
		haptic();
		play.move();
		report();
	}

	onMount(() => {
		cg = Chessground(element, {
			fen: layout,
			orientation,
			coordinates: preferences.coordinates,
			animation: { enabled: !motionReduced(), duration: 150 },
			movable: { free: true, color: 'both', showDests: false },
			premovable: { enabled: false },
			draggable: { enabled: true, deleteOnDropOff: true, showGhost: true },
			highlight: { lastMove: false, check: false },
			drawable: { enabled: false },
			events: {
				// A piece moved, dropped in from a tray or dragged off: a tick as it lands
				change: () => {
					haptic();
					play.move();
					report();
				},
				select: (key) => paint(key)
			}
		});
		const observer = new ResizeObserver(() => cg?.redrawAll());
		observer.observe(element);
		return () => {
			observer.disconnect();
			cg?.destroy();
		};
	});

	// A layout from outside (clear, start position, a pasted FEN) or a flip
	$effect(() => {
		if (!cg) return;
		if (cg.getFen() !== layout) cg.set({ fen: layout });
		cg.set({ orientation });
	});

	// While a brush or the eraser is picked, taps paint instead of picking pieces up
	$effect(() => {
		cg?.set({
			movable: { color: tool === 'move' ? 'both' : undefined },
			draggable: { enabled: tool === 'move' }
		});
	});

	function grab(event: MouseEvent | TouchEvent, piece: Piece) {
		if (!cg || ('button' in event && event.button !== 0)) return;
		cg.dragNewPiece(piece, event);
	}

	// Touch: start the drag without the page scrolling (so not passive, which Svelte's ontouchstart
	// is), and a tap that barely moved picks the brush, since no click follows a cancelled touch
	function touchGrab(node: HTMLElement, piece: Piece) {
		let from: { x: number; y: number } | null = null;
		const start = (e: TouchEvent) => {
			e.preventDefault();
			from = { x: e.touches[0].clientX, y: e.touches[0].clientY };
			grab(e, piece);
		};
		const end = (e: TouchEvent) => {
			const to = e.changedTouches[0];
			if (from && Math.hypot(to.clientX - from.x, to.clientY - from.y) < 8) {
				pick(piece.color, piece.role);
			}
			from = null;
		};
		node.addEventListener('touchstart', start, { passive: false });
		node.addEventListener('touchend', end);
		return {
			destroy() {
				node.removeEventListener('touchstart', start);
				node.removeEventListener('touchend', end);
			}
		};
	}

	function pick(color: Side, role: Role) {
		tool = picked(color, role) ? 'move' : { color, role };
	}
</script>

{#snippet tray(color: Side)}
	<div
		class="tray grid grid-cols-6 gap-1 rounded-base preset-filled-surface-100-900 p-1"
		role="toolbar"
		aria-label="{color === 'white' ? 'White' : 'Black'} pieces"
	>
		{#each ROLES as role (role)}
			<button
				type="button"
				class="aspect-square rounded-base transition-colors hover:preset-tonal {picked(color, role)
					? 'preset-accent-soft ring-2 ring-accent'
					: ''}"
				aria-label="{color} {role}"
				aria-pressed={picked(color, role)}
				title="Drag onto the board, or tap to place it square by square"
				onmousedown={(e) => grab(e, { color, role })}
				use:touchGrab={{ color, role }}
				onclick={() => pick(color, role)}
			>
				<span class="cg-wrap size-full"><piece class="{role} {color}"></piece></span>
			</button>
		{/each}
	</div>
{/snippet}

<div class="flex flex-col gap-2">
	{@render tray(orientation === 'white' ? 'black' : 'white')}
	<!-- Re-measure the board on each press (see Board.svelte) -->
	<div
		data-board
		class="aspect-square w-full overflow-hidden rounded-container"
		onpointerdowncapture={() => cg?.state.dom.bounds.clear()}
	>
		<div bind:this={element} class="size-full"></div>
	</div>
	{@render tray(orientation)}
	<div class="flex items-center gap-1" role="group" aria-label="What a tap does">
		<button
			type="button"
			class="btn btn-sm {tool === 'move' ? 'preset-accent' : 'preset-tonal'}"
			aria-pressed={tool === 'move'}
			onclick={() => (tool = 'move')}><Hand class="size-4" /> Move pieces</button
		>
		<button
			type="button"
			class="btn btn-sm {tool === 'erase' ? 'preset-accent' : 'preset-tonal'}"
			aria-pressed={tool === 'erase'}
			onclick={() => (tool = tool === 'erase' ? 'move' : 'erase')}
			><Eraser class="size-4" /> Erase</button
		>
		<p class="ml-auto text-xs text-muted">Drag a piece off the board to remove it</p>
	</div>
</div>

<style>
	/* Tray pieces reuse the board's piece images (whichever set is picked). cg-wrap sits on an inner
	   span: chessground's unlayered display: block on it would beat the tray's grid */
	.tray :global(piece) {
		position: static;
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}
</style>
