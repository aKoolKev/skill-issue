<script lang="ts">
	import { onDestroy } from 'svelte';
	import { resolve } from '$app/paths';
	import { Dialog, Portal } from '@skeletonlabs/skeleton-svelte';
	import {
		ArrowLeft,
		Pause,
		Play,
		RotateCcw,
		Settings2,
		TimerReset,
		Flag,
		X
	} from '@lucide/svelte';
	import ClearableInput from '$lib/components/ClearableInput.svelte';
	import { readLocal, writeLocal } from '$lib/storage';
	import { buzz } from '$lib/haptics';
	import { play } from '$lib/sound.svelte';
	import {
		formatClock,
		newClock,
		pause,
		press,
		remaining,
		resume,
		tick,
		type ClockState,
		type Side
	} from '$lib/chessClock';

	// A chess clock for over-the-board games ($lib/chessClock.ts). Pick a time control, then the
	// clock fills the screen: two halves, the far one upside down on a phone so it reads right for
	// the player across the table. Tap your half to end your turn. Space does it on a keyboard.
	const PRESETS = [
		{ minutes: 1, increment: 0, kind: 'Bullet' },
		{ minutes: 3, increment: 0, kind: 'Blitz' },
		{ minutes: 3, increment: 2, kind: 'Blitz' },
		{ minutes: 5, increment: 0, kind: 'Blitz' },
		{ minutes: 5, increment: 3, kind: 'Blitz' },
		{ minutes: 10, increment: 0, kind: 'Rapid' },
		{ minutes: 10, increment: 5, kind: 'Rapid' },
		{ minutes: 15, increment: 10, kind: 'Rapid' },
		{ minutes: 30, increment: 0, kind: 'Classical' }
	];
	const label = (m: number, i: number) => `${m}+${i}`;

	const saved = readLocal<{ minutes: number; increment: number }>('clock-setup', {
		minutes: 5,
		increment: 3
	});
	let minutes = $state(saved.minutes);
	let increment = $state(saved.increment);
	let customMinutes = $state(String(saved.minutes));
	let customIncrement = $state(String(saved.increment));
	const customError = $derived.by(() => {
		const m = Number(customMinutes);
		const i = Number(customIncrement);
		if (!Number.isFinite(m) || m < 0.5 || m > 180) return 'Minutes: between 0.5 and 180.';
		if (!Number.isInteger(i) || i < 0 || i > 60) return 'Increment: whole seconds, 0 to 60.';
		return '';
	});

	let clock = $state<ClockState | null>(null);
	let open = $state(false);
	let now = $state(performance.now());
	/** The side that moved first is White */
	let white = $state<Side | null>(null);
	let frame = 0;
	let wakeLock: WakeLockSentinel | null = null;

	const running = $derived(clock?.active !== null && clock?.active !== undefined);
	const inProgress = $derived(
		clock !== null && clock.flagged === null && (running || clock.paused !== null)
	);

	function pick(m: number, i: number) {
		minutes = m;
		increment = i;
		customMinutes = String(m);
		customIncrement = String(i);
		writeLocal('clock-setup', { minutes: m, increment: i });
	}

	function start() {
		clock = newClock(minutes, increment);
		white = null;
		open = true;
		now = performance.now();
	}

	// While a clock runs: redraw every frame, flag it at zero, and keep the screen awake
	$effect(() => {
		if (!running) return;
		const loop = () => {
			now = performance.now();
			if (clock) {
				const next = tick(clock, now);
				if (next !== clock) {
					clock = next;
					buzz('wrong');
					play.wrong();
				}
			}
			frame = requestAnimationFrame(loop);
		};
		frame = requestAnimationFrame(loop);
		void navigator.wakeLock
			?.request('screen')
			.then((lock) => (wakeLock = lock))
			.catch(() => {});
		return () => {
			cancelAnimationFrame(frame);
			void wakeLock?.release().catch(() => {});
			wakeLock = null;
		};
	});
	onDestroy(() => cancelAnimationFrame(frame));

	function tap(side: Side) {
		if (!clock) return;
		const first = clock.active === null && clock.moves[0] + clock.moves[1] === 0;
		clock = press(clock, side, performance.now());
		if (first && clock.active !== null) white = clock.active;
	}
	function togglePause() {
		if (!clock) return;
		const t = performance.now();
		clock = clock.paused !== null ? resume(clock, t) : pause(clock, t);
		now = t;
	}
	function reset() {
		clock = newClock(minutes, increment);
		white = null;
	}
	function close() {
		if (clock && running) clock = pause(clock, performance.now());
		open = false;
	}

	function onkeydown(event: KeyboardEvent) {
		// Escape is the Dialog's own (it closes through onOpenChange)
		if (!open || !clock) return;
		if (event.key === ' ') {
			// Space ends the turn of whoever's clock is running (or starts the game), even when a
			// button has focus: stop the browser pressing that button too
			event.preventDefault();
			tap(clock.active ?? 1);
		}
	}

	/** Before the first tap: nobody's clock has run yet */
	const notStarted = $derived(
		clock !== null &&
			clock.active === null &&
			clock.paused === null &&
			clock.flagged === null &&
			clock.moves[0] + clock.moves[1] === 0 &&
			white === null
	);

	const nameOf = (side: Side) =>
		white === null ? (side === 0 ? 'Player 1' : 'Player 2') : side === white ? 'White' : 'Black';
</script>

<svelte:head>
	<title>Chess clock · Skill Issue</title>
</svelte:head>

<svelte:window {onkeydown} />

{#snippet half(side: Side)}
	{#if clock}
		{@const ms = remaining(clock, side, now)}
		{@const isActive = clock.active === side}
		{@const lost = clock.flagged === side}
		<button
			type="button"
			class="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-2 rounded-container p-4 transition-colors select-none {side ===
			1
				? 'rotate-180 md:rotate-0'
				: ''} {lost ? 'bg-error-500/25' : isActive ? 'preset-accent' : 'preset-tonal'}"
			aria-label="{nameOf(side)}: {formatClock(ms)}{isActive
				? ', running. Tap to end your turn'
				: ''}"
			onclick={() => tap(side)}
		>
			<span class="text-sm font-semibold tracking-wide uppercase opacity-80">{nameOf(side)}</span>
			<span
				class="text-7xl leading-none font-bold tracking-tight tabular-nums sm:text-8xl {ms <
					20_000 &&
				!lost &&
				!isActive
					? 'text-tint-error'
					: ''}">{formatClock(ms)}</span
			>
			<span class="text-sm opacity-80">
				{#if lost}
					<span class="flex items-center gap-1 font-semibold"
						><Flag class="size-4" aria-hidden="true" /> Time’s up</span
					>
				{:else if notStarted}
					Black taps their side to start White’s clock
				{:else}
					{clock.moves[side]} moves
				{/if}
			</span>
		</button>
	{/if}
{/snippet}

<main class="page-enter mx-auto flex max-w-3xl flex-col gap-5 px-4 py-6 md:py-8">
	<a href={resolve('/tools')} class="btn self-start btn-sm hover:preset-tonal">
		<ArrowLeft class="size-4" /> Tools
	</a>

	<header class="flex flex-col gap-1">
		<h1 class="flex items-center gap-3 h3">
			<TimerReset class="size-7 text-accent-icon" aria-hidden="true" /> Chess clock
		</h1>
		<p class="text-muted">
			For a game over the board. Set the phone between you; the far half turns to face your
			opponent.
		</p>
	</header>

	{#if inProgress && !open}
		<button type="button" class="btn self-start preset-accent btn-lg" onclick={() => (open = true)}>
			<Play class="size-5" /> Back to the game
		</button>
	{/if}

	<section
		class="flex flex-col gap-4 card preset-filled-surface-100-900 p-5"
		aria-labelledby="tc-heading"
	>
		<h2 id="tc-heading" class="h6">Time control</h2>
		<ul class="grid grid-cols-3 gap-2 sm:grid-cols-5" aria-label="Presets">
			{#each PRESETS as p (label(p.minutes, p.increment))}
				{@const chosen = minutes === p.minutes && increment === p.increment}
				<li>
					<button
						type="button"
						class="flex w-full flex-col items-center rounded-base border px-2 py-2 {chosen
							? 'border-primary-500 preset-accent-soft'
							: 'border-surface-200-800 hover:preset-tonal'}"
						aria-pressed={chosen}
						onclick={() => pick(p.minutes, p.increment)}
					>
						<span class="text-lg font-bold tabular-nums">{label(p.minutes, p.increment)}</span>
						<span class="text-xs text-muted">{p.kind}</span>
					</button>
				</li>
			{/each}
		</ul>

		<details class="group">
			<summary class="flex cursor-pointer items-center gap-2 text-sm font-medium">
				<Settings2 class="size-4" aria-hidden="true" /> Your own
			</summary>
			<form
				class="mt-3 flex flex-wrap items-end gap-3"
				onsubmit={(e) => {
					e.preventDefault();
					if (!customError) pick(Number(customMinutes), Number(customIncrement));
				}}
			>
				<div class="flex w-32 flex-col gap-1">
					<label for="clock-minutes" class="text-sm">Minutes</label>
					<ClearableInput
						id="clock-minutes"
						type="number"
						inputmode="decimal"
						min="0.5"
						max="180"
						step="0.5"
						clearLabel="Clear minutes"
						bind:value={customMinutes}
					/>
				</div>
				<div class="flex w-32 flex-col gap-1">
					<label for="clock-increment" class="text-sm">Increment (s)</label>
					<ClearableInput
						id="clock-increment"
						type="number"
						inputmode="numeric"
						min="0"
						max="60"
						clearLabel="Clear increment"
						bind:value={customIncrement}
					/>
				</div>
				<button type="submit" class="btn preset-tonal" disabled={Boolean(customError)}
					>Use it</button
				>
				{#if customError}<p class="w-full text-sm text-tint-error" role="alert">
						{customError}
					</p>{/if}
			</form>
		</details>

		<button type="button" class="btn self-start preset-accent btn-lg" onclick={start}>
			<Play class="size-5" /> Start {label(minutes, increment)}
		</button>
	</section>
</main>

<!-- The clock itself: the whole screen, above the app's bars, as a Skeleton Dialog (focus stays
     inside; Escape closes and pauses it) -->
<Dialog
	open={open && clock !== null}
	onOpenChange={(d) => !d.open && close()}
	closeOnInteractOutside={false}
>
	<Portal>
		<Dialog.Positioner class="fixed inset-0 z-50">
			<Dialog.Content
				class="flex size-full flex-col gap-2 bg-surface-50-950 p-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))] md:flex-row md:p-4"
			>
				<Dialog.Title class="sr-only">Chess clock, {label(minutes, increment)}</Dialog.Title>
				{#if clock}
					{@render half(1)}
					<div
						class="flex shrink-0 items-center justify-center gap-2 md:flex-col"
						role="toolbar"
						aria-label="Clock controls"
					>
						<button
							type="button"
							class="btn-icon preset-tonal"
							aria-label={clock.paused !== null ? 'Resume' : 'Pause'}
							disabled={clock.paused === null && !running}
							onclick={togglePause}
						>
							{#if clock.paused !== null}<Play class="size-5" />{:else}<Pause class="size-5" />{/if}
						</button>
						<button
							type="button"
							class="btn-icon preset-tonal"
							aria-label="Reset the clock"
							onclick={reset}
						>
							<RotateCcw class="size-5" />
						</button>
						<button
							type="button"
							class="btn-icon preset-tonal"
							aria-label="Close the clock"
							onclick={close}
						>
							<X class="size-5" />
						</button>
					</div>
					{@render half(0)}
				{/if}
			</Dialog.Content>
		</Dialog.Positioner>
	</Portal>
</Dialog>
