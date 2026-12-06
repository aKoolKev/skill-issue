import { prefersReducedMotion } from 'svelte/motion';
import { backOut, cubicOut } from 'svelte/easing';
import type { TransitionConfig } from 'svelte/transition';

// Svelte transitions ignore the OS "reduce motion" setting, so every one in the app
// goes through this: the given length normally, instant when motion is reduced.
export function ms(duration: number) {
	return prefersReducedMotion.current ? 0 : duration;
}

// A small springy grow-in, for things that just changed: a count ticking up, a badge
// appearing. The element needs to be inline-block (or block) for the scale to show.
export function pop(_node: Element, { duration = 250 } = {}): TransitionConfig {
	return {
		duration: ms(duration),
		easing: backOut,
		css: (t) => `opacity: ${Math.min(1, t * 2)}; transform: scale(${0.6 + 0.4 * t})`
	};
}

// Slides up a few pixels while fading in: new cards and rows arriving.
// delay staggers a row of them.
export function rise(_node: Element, { duration = 220, y = 12, delay = 0 } = {}): TransitionConfig {
	return {
		duration: ms(duration),
		delay: ms(delay),
		easing: cubicOut,
		css: (t, u) => `opacity: ${t}; transform: translateY(${u * y}px)`
	};
}

// Shrinks a little while fading out: a card leaving its column (deleted or moved).
// A theme can set --leave-blur (e.g. 6px) to blur it away as well, like Phantom's ghosts
// phasing through a wall (custom-themes/extras.css).
export function leave(node: Element, { duration = 160 } = {}): TransitionConfig {
	const blur = parseFloat(getComputedStyle(node).getPropertyValue('--leave-blur')) || 0;
	return {
		duration: ms(blur ? duration * 2 : duration),
		easing: cubicOut,
		css: (t, u) =>
			`opacity: ${t}; transform: scale(${0.96 + 0.04 * t})` +
			(blur ? `; filter: blur(${u * blur}px)` : '')
	};
}

/** use:inView={(visible) => ...}: tells you each time the element comes into or leaves the
 *  screen. Charts use it to replay their entrance when scrolled back to (like CountUp). */
export function inView(node: Element, onChange: (visible: boolean) => void) {
	const observer = new IntersectionObserver(([entry]) => {
		// Next frame, so a chart is drawn in its starting state first and the motion plays
		requestAnimationFrame(() => onChange(entry.isIntersecting));
	});
	observer.observe(node);
	return { destroy: () => observer.disconnect() };
}
