<script lang="ts" module>
	let hinted = false; // this visit: they've seen that it moves, or already swiped one
</script>

<script lang="ts">
	import { onDestroy, type Snippet } from 'svelte';
	import { haptic } from '$lib/haptics';
	import { motionReduced } from '$lib/preferences.svelte';

	// A card you throw off the screen to get the next one, which waits underneath. It can hold
	// anything, even something taller than the screen: up and down still scrolls the page, and only
	// a sideways swipe picks the card up. From then on it's exactly under the finger. Let go and it
	// flies on the way it was thrown, at that speed, or springs back.
	//
	// The parent swaps the content in `onswipe` (usually with {#key}). What flies off is a copy, so
	// the next card is ready at once. Always keep a button that does the same, for keyboards.
	let {
		enabled = true,
		onswipe,
		under,
		mouseFrom,
		children
	}: {
		enabled?: boolean;
		/** Thrown: show the next one */
		onswipe: () => void;
		/** The next card. Sits exactly where the one on top does. */
		under?: Snippet;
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
	const TYPING = 'input, textarea, select, [contenteditable]';

	type Point = { x: number; y: number };
	let el: HTMLElement;
	let lifted = $state(false); // off the page: it gets a background, and the next one shows
	// x and y are the finger's place minus the card's, start is where the finger went down
	let held: (Point & { id: number; start: Point }) | null = null;
	let moved: Point = { x: 0, y: 0 };
	let trail: (Point & { time: number })[] = []; // the last moments, for the speed
	let swiped = false; // the click after a swipe isn't a tap
	let settling: Animation | undefined;

	const place = ({ x, y }: Point) =>
		`translate(${x}px, ${y}px) rotate(${Math.max(-MAX_TILT, Math.min(MAX_TILT, x * TILT))}deg)`;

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
		if (!enabled || held || e.button !== 0) return;
		const target = e.target as Element;
		if (target.closest(TYPING)) return;
		if (e.pointerType === 'mouse' && mouseFrom && !target.closest(mouseFrom)) return;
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
			lifted = true;
			hinted = true;
			el.setPointerCapture(e.pointerId); // only now, or a tap would never reach a button
		}
		moved = { x: e.clientX - held.x, y: e.clientY - held.y };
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
		if (off) away(flicked ? thrown : { x: moved.x, y: 0 }, Math.hypot(thrown.x, thrown.y));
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

	function away(way: Point, speed: number) {
		haptic();
		if (!motionReduced()) fly(way, speed);
		onswipe();
		// Only if the parent kept this one instead of making a new card
		el.style.transform = '';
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

	// Once a visit, on touch screens: it leans to the right and comes back, to show it can be swiped
	$effect(() => {
		if (!enabled || hinted || motionReduced() || !matchMedia('(pointer: coarse)').matches) return;
		const wait = setTimeout(() => {
			if (held || settling) return;
			hinted = true;
			lifted = true;
			el.style.transformOrigin = '50% 20rem';
			settle(
				[place({ x: 0, y: 0 }), place({ x: el.clientWidth * 0.2, y: 0 }), place({ x: 0, y: 0 })],
				{ duration: 1000, easing: 'cubic-bezier(0.45, 0, 0.2, 1)' }
			);
		}, 900);
		return () => clearTimeout(wait);
	});

	onDestroy(() => settling?.cancel());
</script>

<div class="relative">
	{#if under && enabled}
		<!-- sticky: when the page is scrolled down, the next card waits at the top of the screen, which
		     is also where it lands -->
		<div class="absolute inset-0 {lifted ? '' : 'invisible'}" inert aria-hidden="true">
			<div class="sticky top-20">{@render under()}</div>
		</div>
	{/if}
	<!-- Up and down is left to the browser, for scrolling. Capture: a swipe that starts on a button
	     mustn't press it, and the content must not keep the browser from scrolling. -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		bind:this={el}
		class="relative {enabled ? 'touch-pan-y touch-pinch-zoom' : ''} {lifted ? 'lifted' : ''}"
		ontouchstartcapture={(e) => enabled && e.stopPropagation()}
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
