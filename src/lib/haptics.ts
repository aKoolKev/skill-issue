// A light tick on every button, menu item and nav tab on phones, like a native
// app (hapticsEverywhere, started by the layout). To leave something out on
// purpose, give it or a wrapper `data-no-haptic`.
//
// Android browsers have navigator.vibrate. iPhone Safari doesn't, but since
// iOS 17.4 toggling a switch-style checkbox (<input type="checkbox" switch>)
// plays the system's tick. Desktops have neither and nothing happens.
//
// iOS 26.5 changed the rules: the tick now only plays when a finger actually
// lands on the switch's label. Clicking a hidden one from code (what haptic()
// does) is ignored there. So each button gets hapticTap, which puts an
// invisible label over it for the finger to land on.
//
// Haptics also need the iPhone's Settings > Sounds & Haptics > System Haptics on.
//
// From doneable (the template's "Pull to refresh and haptics" recipe), plus buzz() below: a
// different feel for a right answer, a wrong one and a big win, where it means something.

// short enough to feel like a tick, long enough that Android motors spin up
const VIBRATE_MS = 15;

// what ticks: buttons, the task menu's items (divs with role menuitem /
// menuitemradio), and the nav bars' links
const TAPPABLE = 'button, [role="button"], [role^="menuitem"], a.btn, nav a[href]';

/** Safari 17.4+ knows the switch attribute; other browsers don't. */
const hasSwitch = () =>
	typeof HTMLInputElement !== 'undefined' && 'switch' in HTMLInputElement.prototype;

/** Turned off on the profile page (Preferences). applyPreferences mirrors it onto
 *  <html data-haptics="off">: that hides the iPhone labels (layout.css), and this
 *  check stops the vibrations on Android. */
const hapticsOff = () =>
	typeof document !== 'undefined' && document.documentElement.dataset.haptics === 'off';

// elements that already have their label, so nothing gets two
const attached = new WeakSet<HTMLElement>();

const isDisabled = (el: HTMLElement) =>
	(el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true';

/**
 * A tick from code, for moments that aren't a tap on a button (swiping between
 * tabs). Android vibrates; iPhones only tick on iOS 17.4 to 26.4.
 * Call it from inside a touch or click: browsers only allow it then.
 */
export function haptic() {
	if (typeof navigator === 'undefined') return; // on the server: do nothing
	if (hapticsOff()) return;
	if (typeof navigator.vibrate === 'function') {
		navigator.vibrate(VIBRATE_MS);
		return;
	}
	if (!hasSwitch()) return;
	// hidden (display: none), so it can never take focus from what was tapped
	const label = document.createElement('label');
	label.ariaHidden = 'true';
	label.style.display = 'none';
	const input = document.createElement('input');
	input.type = 'checkbox';
	input.setAttribute('switch', '');
	label.appendChild(input);
	document.head.appendChild(label);
	label.click(); // clicking the label toggles the switch, which plays the tick
	label.remove();
}

/**
 * A tick on every tap of one element. Works on every iOS that has the switch
 * tick, 26.5 included.
 *
 * On an iPhone or iPad it fills the element with an invisible label wired to a
 * hidden switch. The finger lands on the label, which is what makes iOS tick;
 * that tap stops there, and a moment later the element is clicked for real, so
 * its onclick (and the form it submits) run as before. A moment later because
 * iOS only ticks if what was tapped is still on the page, and a click can
 * re-render it away (e.g. a menu item closing its menu). The label is hidden
 * from screen readers and can't be tabbed to, so keyboards and assistive tech
 * press the element as usual (without a tick).
 *
 * Elsewhere (Android) it vibrates on click; desktops do nothing.
 */
export function hapticTap(node: HTMLElement) {
	if (attached.has(node)) return;
	if (!hasSwitch()) {
		const vibrate = () => !hapticsOff() && navigator.vibrate?.(VIBRATE_MS);
		node.addEventListener('click', vibrate);
		return () => node.removeEventListener('click', vibrate);
	}
	// Safari on a Mac has the switch too, but no motor, and a mouse needs no
	// help: only touch screens get the label
	if (!matchMedia('(pointer: coarse)').matches) return;

	const label = document.createElement('label');
	label.ariaHidden = 'true';
	label.dataset.hapticTrigger = '';
	// covers the element, corners and all, without changing how it looks
	Object.assign(label.style, {
		position: 'absolute',
		inset: '0',
		zIndex: '1',
		borderRadius: 'inherit',
		cursor: 'inherit',
		webkitTapHighlightColor: 'transparent'
	});
	const input = document.createElement('input');
	input.type = 'checkbox';
	input.setAttribute('switch', '');
	input.tabIndex = -1;
	input.style.display = 'none';
	label.appendChild(input);

	const wasStatic = getComputedStyle(node).position === 'static';
	if (wasStatic) node.style.position = 'relative';
	node.appendChild(label);
	attached.add(node);

	function onclick(e: MouseEvent) {
		// both the tap on the label and the click it passes to the switch stop
		// here, so the element doesn't see them; it gets its own click below
		e.stopPropagation();
		if (e.target !== label) return;
		// stopPropagation only stops listeners, not default actions: Safari still
		// lets a tap on the label submit the form of the submit button it sits in.
		// Clicking that button again below would then submit it a second time
		// (a new task added twice), so skip the click if the form already went.
		const form = node instanceof HTMLButtonElement ? node.form : null;
		let submitted = false;
		const onsubmit = () => (submitted = true);
		form?.addEventListener('submit', onsubmit, true);
		setTimeout(() => {
			form?.removeEventListener('submit', onsubmit, true);
			if (!submitted && !isDisabled(node)) node.click();
		});
	}
	label.addEventListener('click', onclick);

	return () => {
		attached.delete(node);
		label.removeEventListener('click', onclick);
		label.remove();
		if (wasStatic) node.style.position = '';
	};
}

/**
 * Ticks on every tap of a TAPPABLE element across the app, started once by the
 * layout. On iPhones and iPads it gives each one hapticTap's label, including
 * ones that show up later (dialogs, menus, new pages), and puts a label back if
 * Svelte clears an element's contents. Elsewhere one click listener vibrates.
 * Returns a cleanup.
 */
export function hapticsEverywhere() {
	const wanted = (el: Element | null): el is HTMLElement =>
		el instanceof HTMLElement && el.matches(TAPPABLE) && !el.closest('[data-no-haptic]');

	if (!hasSwitch()) {
		if (typeof navigator.vibrate !== 'function') return () => {};
		const onclick = (e: MouseEvent) => {
			const el = (e.target as Element).closest?.(TAPPABLE) ?? null;
			if (wanted(el) && !isDisabled(el) && !hapticsOff()) navigator.vibrate(VIBRATE_MS);
		};
		document.addEventListener('click', onclick, true);
		return () => document.removeEventListener('click', onclick, true);
	}
	if (!matchMedia('(pointer: coarse)').matches) return () => {};

	const scan = (root: Element) => {
		if (wanted(root)) hapticTap(root);
		root.querySelectorAll(TAPPABLE).forEach((el) => wanted(el) && hapticTap(el));
	};
	scan(document.body);

	const observer = new MutationObserver((records) => {
		for (const record of records) {
			for (const node of record.addedNodes) {
				if (node instanceof Element && !node.hasAttribute('data-haptic-trigger')) scan(node);
			}
			// Svelte empties an element in one go (textContent = '') when its list
			// becomes empty, taking the label with it: put it back
			for (const node of record.removedNodes) {
				const parent = record.target;
				if (
					node instanceof HTMLElement &&
					node.hasAttribute('data-haptic-trigger') &&
					parent instanceof HTMLElement &&
					parent.isConnected &&
					attached.has(parent)
				) {
					parent.appendChild(node);
				}
			}
		}
	});
	observer.observe(document.body, { childList: true, subtree: true });
	return () => observer.disconnect();
}

// Patterns for Android (ms of buzz, pause, buzz...). iPhones can only tick, so they get one tick
// for each (iOS 17.4 to 26.4; later versions only tick on a real tap, which hapticTap covers).
const PATTERNS = {
	/** A move played or a right answer: one short tick */
	right: [15],
	/** A wrong answer: two firm knocks */
	wrong: [35, 70, 35],
	/** A level up, quest or achievement: a little drumroll */
	win: [20, 50, 20, 50, 60]
} as const;

/** A buzz that says how it went. Call it from inside a tap, like haptic(). */
export function buzz(kind: keyof typeof PATTERNS) {
	if (typeof navigator === 'undefined' || hapticsOff()) return;
	if (typeof navigator.vibrate === 'function') navigator.vibrate([...PATTERNS[kind]]);
	else haptic();
}
