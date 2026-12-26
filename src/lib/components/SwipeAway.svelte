<script lang="ts" module>
	/** Which card a swipe asks for */
	export type Way = 'next' | 'previous';

	/** Where a new card starts when the page is scrolled down: just under the header */
	export const restingTop = () =>
		(parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) + 24;

	let waitedAt: number | null = null; // where the next card was on screen as the last one was thrown

	/** Scrolls back up to a new card, unless its top is already on screen */
	export function showTop(card: HTMLElement) {
		const by = card.getBoundingClientRect().top - restingTop();
		if (by < 0 && scrollY > 0) scrollBy({ top: by, behavior: 'instant' });
		if (waitedAt === null) return;
		// A shorter page can't always scroll that far: then it slides the rest of the way
		const off = waitedAt - card.getBoundingClientRect().top;
		waitedAt = null;
		if (Math.abs(off) < 1 || motionReduced()) return;
		card.animate([{ transform: `translateY(${off}px)` }, { transform: 'none' }], {
			duration: 250,
			easing: 'cubic-bezier(0.23, 1, 0.32, 1)'
		});
	}

	// This visit: they've seen that it moves, or already swiped one. Cards and pages apart.
	const hinted = { cards: false, pages: false };
</script>

<script lang="ts">
	import { onDestroy, tick, type Snippet } from 'svelte';
	import { haptic } from '$lib/haptics';
	import { motionReduced } from '$lib/preferences.svelte';

	// A card you throw off the screen to get the next one, which waits underneath. It can hold
	// anything, even something taller than the screen: up and down still scrolls the page, and only
	// a sideways swipe picks the card up. From then on it's exactly under the finger. Let go and it
	// flies on the way it was thrown, at that speed, or springs back.
	//
	// A pile of cards goes on whichever way it's thrown. With `pages` it's like a book: left for the
	// next page, right for the one before.
	//
	// The parent swaps the content in `onswipe`. What flies off is a copy, so the next card is ready
	// at once. Always keep a button that does the same, for keyboards.
	let {
		enabled = true,
		pages,
		onswipe,
		under,
		mouseFrom,
		children
	}: {
		enabled?: boolean;
		/** Like a book, and whether there's a page on that side. With none it only gives a little. */
		pages?: Record<Way, boolean>;
		/** Thrown: show that one. May take a moment (a page change): it waits for the promise. */
		onswipe: (way: Way) => unknown;
		/** The card that way. Sits exactly where the one on top does. */
		under?: Snippet<[Way]>;
		/** With a mouse, only drags that start inside this selector count, so text can be selected */
		mouseFrom?: string;
		children: Snippet;
	} = $props();

	const FAR = 0.3; // of the card's width, or
	const FAST = 0.25; // pixels per ms, a gentle flick: enough to send it off
	const HELD = 80; // ms without moving before letting go: put down, not thrown
	const SLOP = 6; // pixels before it's a swipe and not a tap
	const TILT = 0.03; // degrees it turns for each pixel across
	const MAX_TILT = 8;
	// Not from here: typing, and things you drag yourself, like a board waiting for your move
	const NOT_FROM = 'input, textarea, select, [contenteditable], [data-own-drag]';

	type Point = { x: number; y: number };
	let el: HTMLElement;
	let outer: HTMLElement;
	let lifted = $state(false); // off the page: it gets a background, and the next one shows
	let ready = $state(false); // touched: time to draw the one underneath
	let gone = $state(false); // thrown, and the next one isn't in its place yet
	let way = $state<Way>('next');
	let drop = $state(0); // how far down the next one waits, when the page is scrolled past the top
	// x and y are the finger's place minus the card's, start is where the finger went down
	let held: (Point & { id: number; start: Point }) | null = null;
	let moved: Point = { x: 0, y: 0 };
	let trail: (Point & { time: number })[] = []; // the last moments, for the speed
	let swiped = false; // the click after a swipe isn't a tap
	let settling: Animation | undefined;

	const place = ({ x, y }: Point) =>
		`translate(${x}px, ${y}px) rotate(${Math.max(-MAX_TILT, Math.min(MAX_TILT, x * TILT))}deg)`;

	const wayOf = (x: number): Way => (pages && x > 0 ? 'previous' : 'next');
	const can = (to: Way) => !pages || pages[to];
	const kind = $derived(pages ? 'pages' : 'cards');

	function lift() {
		drop = Math.max(0, restingTop() - outer.getBoundingClientRect().top);
		lifted = true;
	}

	/** Moves it by itself; a finger can catch it on the way */
	function settle(frames: string[], options: KeyframeAnimationOptions) {
		const run = (settling = el.animate(
			frames.map((transform) => ({ transform })),
			options
		));
		run.onfinish = () => {
			if (settling !== run) return;
			settling = undefined;
			lifted = false;
		};
	}

	function down(e: PointerEvent) {
		swiped = false;
		if (!enabled || held || gone || e.button !== 0) return;
		const target = e.target as Element;
		if (target.closest(NOT_FROM)) return;
		if (e.pointerType === 'mouse' && mouseFrom && !target.closest(mouseFrom)) return;
		ready = true;
		moved = { x: 0, y: 0 };
		if (settling) {
			const now = new DOMMatrix(getComputedStyle(el).transform);
			moved = { x: now.m41, y: now.m42 };
			settling.cancel();
			settling = undefined;
			el.style.transform = place(moved);
		} else {
			// It hangs from where it's held
			const box = el.getBoundingClientRect();
			el.style.transformOrigin = `${e.clientX - box.left}px ${e.clientY - box.top}px`;
		}
		const start = { x: e.clientX, y: e.clientY };
		held = { id: e.pointerId, x: start.x - moved.x, y: start.y - moved.y, start };
		trail = [{ ...start, time: e.timeStamp }];
	}

	function move(e: PointerEvent) {
		if (!held || e.pointerId !== held.id) return;
		if (!swiped) {
			const across = Math.abs(e.clientX - held.start.x);
			const along = Math.abs(e.clientY - held.start.y);
			if (Math.max(across, along) < SLOP) return;
			if (along > across) return cancel(); // scrolling
			swiped = true;
			lift();
			hinted[kind] = true;
			el.setPointerCapture(e.pointerId); // only now, or a tap would never reach a button
		}
		moved = { x: e.clientX - held.x, y: e.clientY - held.y };
		way = wayOf(moved.x);
		if (!can(way)) moved = { x: moved.x * 0.15, y: 0 }; // the first or last page
		el.style.transform = place(moved);
		trail = [
			...trail.filter(({ time }) => e.timeStamp - time < HELD),
			{ x: e.clientX, y: e.clientY, time: e.timeStamp }
		];
	}

	function up(e: PointerEvent) {
		if (!held || e.pointerId !== held.id) return;
		if (!swiped) return cancel();
		held = null;
		const first = trail[0];
		const end = trail[trail.length - 1];
		// While it moved. Lifting the finger takes a moment too, which would make every throw slower.
		const time = e.timeStamp - end.time > HELD ? Infinity : Math.max(1, end.time - first.time);
		const thrown = { x: (end.x - first.x) / time, y: (end.y - first.y) / time };
		// Sideways, like it was picked up. A flick back toward the start means they changed their mind.
		const flicked = Math.abs(thrown.x) > FAST;
		const off = flicked ? thrown.x * moved.x > 0 : Math.abs(moved.x) > el.clientWidth * FAR;
		if (off && can(way))
			away(flicked ? thrown : { x: moved.x, y: 0 }, Math.hypot(thrown.x, thrown.y));
		else back();
	}

	function cancel() {
		if (!held) return;
		held = null;
		back();
	}

	function back() {
		const from = el.style.transform;
		el.style.transform = '';
		if (!from || motionReduced()) {
			lifted = false;
			return;
		}
		settle([from, place({ x: 0, y: 0 })], {
			duration: 320,
			easing: 'cubic-bezier(0.3, 1.25, 0.5, 1)'
		});
	}

	async function away(to: Point, speed: number) {
		haptic();
		if (!motionReduced()) fly(to, speed);
		el.style.transform = '';
		waitedAt = outer.getBoundingClientRect().top + drop;
		const swap = onswipe(way);
		if (swap instanceof Promise) {
			// Until then the next one shows from underneath
			gone = true;
			await swap.catch(() => {});
		}
		await tick();
		if (!outer?.isConnected) {
			waitedAt = null; // the parent made a new card, which has shown itself
			return;
		}
		// Move the page so it's where it waited
		showTop(outer);
		gone = false;
		lifted = false;
	}

	/** Sends off a copy, over the whole screen so it can leave without making the page wider */
	function fly(way: Point, speed: number) {
		const from = el.style.transform;
		el.style.transform = '';
		const box = el.getBoundingClientRect();
		const copy = el.cloneNode(true) as HTMLElement;
		// Ids belong to the page's own elements. Drawings keep theirs: arrowheads are found by id.
		for (const it of copy.querySelectorAll('[id]:not(svg *)')) it.removeAttribute('id');
		copy.style.cssText += `position:absolute;margin:0;left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px;will-change:transform`;
		const sky = document.createElement('div');
		sky.style.cssText = 'position:fixed;inset:0;overflow:clip;pointer-events:none;z-index:40';
		sky.dataset.flying = ''; // the root layout skips its cross-fade then
		sky.inert = true;
		sky.ariaHidden = 'true';
		sky.append(copy);
		document.body.append(sky);

		// In a straight line until it's past the edge, and a bit more, as it's turned
		const extra = 40 + box.height * Math.sin((MAX_TILT * Math.PI) / 180);
		const far = (way.x > 0 ? innerWidth - box.left - moved.x : box.right + moved.x) + extra;
		const to = {
			x: moved.x + Math.sign(way.x) * far,
			y: moved.y + (way.y / Math.abs(way.x)) * far
		};
		const length = Math.hypot(to.x - moved.x, to.y - moved.y);
		// As fast as it was thrown, within reason
		const duration = Math.min(450, Math.max(120, length / Math.max(speed, 1.2)));
		const flight = copy.animate([{ transform: from }, { transform: place(to) }], {
			duration,
			easing: speed > 1.2 ? 'linear' : 'cubic-bezier(0.4, 0.2, 0.8, 0.8)',
			fill: 'forwards'
		});
		flight.onfinish = flight.oncancel = () => sky.remove();
	}

	// Once a visit, on touch screens: it leans to the side and comes back, to show it can be swiped
	$effect(() => {
		const right = !pages?.next;
		if (
			!enabled ||
			hinted[kind] ||
			(pages && !pages.next && !pages.previous) ||
			motionReduced() ||
			!matchMedia('(pointer: coarse)').matches
		)
			return;
		const wait = setTimeout(() => {
			if (held || settling || gone) return;
			hinted[kind] = true;
			ready = true;
			way = right && pages ? 'previous' : 'next';
			lift();
			el.style.transformOrigin = '50% 20rem';
			settle(
				[
					place({ x: 0, y: 0 }),
					place({ x: el.clientWidth * (right ? 0.2 : -0.2), y: 0 }),
					place({ x: 0, y: 0 })
				],
				{ duration: 1000, easing: 'cubic-bezier(0.45, 0, 0.2, 1)' }
			);
		}, 900);
		return () => clearTimeout(wait);
	});

	onDestroy(() => settling?.cancel());
</script>

<div bind:this={outer} class="relative">
	{#if under && (enabled || gone) && ready}
		<!-- When the page is scrolled down, the next card waits at the top of the screen (drop), which is
		     also where it lands. Clipped at rest, so a longer one doesn't make the page longer. -->
		<div
			class="absolute inset-0 {lifted || gone ? '' : 'invisible overflow-clip'}"
			inert
			aria-hidden="true"
		>
			<div style:margin-top="{drop}px">{@render under(way)}</div>
		</div>
	{/if}
	<!-- Up and down is left to the browser, for scrolling. Capture: a swipe that starts on a button
	     mustn't press it, and the content must not keep the browser from scrolling. -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		bind:this={el}
		class="relative {enabled ? 'touch-pan-y touch-pinch-zoom' : ''} {lifted ? 'lifted' : ''} {gone
			? 'invisible'
			: ''}"
		ontouchstartcapture={(e) =>
			enabled && !(e.target as Element).closest(NOT_FROM) && e.stopPropagation()}
		onpointerdowncapture={down}
		onpointermove={move}
		onpointerup={up}
		onpointercancel={cancel}
		onclickcapture={(e) => {
			if (!swiped) return;
			e.preventDefault();
			e.stopPropagation();
		}}
	>
		{@render children()}
	</div>
</div>

<style>
	/* In a layer of its own. Without one, Safari leaves pieces of a moving card behind. The shadow
	   without blur is an edge around the content, so nothing on the page has to move for it. */
	.lifted {
		z-index: 10;
		will-change: transform;
		user-select: none;
		border-radius: var(--radius-container);
		background-color: light-dark(var(--color-root-bg-light), var(--color-root-bg-dark));
		box-shadow:
			0 0 0 0.75rem light-dark(var(--color-root-bg-light), var(--color-root-bg-dark)),
			0 0.75rem 2.5rem 0.5rem color-mix(in oklab, var(--color-surface-950) 35%, transparent);
	}
</style>
