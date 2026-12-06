<script>
	import Tip from '$lib/components/Tip.svelte';
	import { Moon, Palette, Sun, X } from '@lucide/svelte';
	import { Popover, Portal, SegmentedControl } from '@skeletonlabs/skeleton-svelte';
	import { onMount } from 'svelte';
	import { invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { THEMES } from '$lib/themes';
	import Spinner from './Spinner.svelte';

	// Everything about how the app looks, in one popover: light, dark or the
	// device's setting for everyone, then the color theme when signed in (it's
	// saved to the account). A separate light/dark button used to sit here.

	// theme: the saved one, from the layout's data
	let { theme, signedIn = false, class: className = '' } = $props();

	let open = $state(false);

	// The picker's two sections: the app's own themes (Signature), then a short pick of
	// Skeleton's built-in ones (Classic)
	const THEME_GROUPS = [
		{ label: 'Signature', themes: THEMES.filter((t) => t.custom) },
		{ label: 'Classic', themes: THEMES.filter((t) => !t.custom) }
	];

	// The theme being saved right now, if any. The swatches are locked until it's
	// done, so a second pick can't race the first one's save (or its rollback).
	/** @type {string | null} */
	let savingTheme = $state(null);

	/** @typedef {'light' | 'dark' | 'system'} Mode */
	const MODES = /** @type {const} */ ([
		{ value: 'light', label: 'Light' },
		{ value: 'dark', label: 'Dark' },
		{ value: 'system', label: 'System' }
	]);

	// Light and dark are <html data-mode>; every dark: style in the app keys off
	// it (layout.css). A choice is saved in this browser (localStorage "mode"),
	// which app.html reads before the page draws; System saves nothing and
	// follows the device.
	/** @type {Mode} */
	let mode = $state('system');
	const systemDark = () => matchMedia('(prefers-color-scheme: dark)').matches;

	/** @param {Mode} value */
	function applyMode(value) {
		const dark = value === 'system' ? systemDark() : value === 'dark';
		document.documentElement.dataset.mode = dark ? 'dark' : 'light';
	}

	/** @param {Mode} value */
	function pickMode(value) {
		mode = value;
		applyMode(value);
		try {
			if (value === 'system') localStorage.removeItem('mode');
			else localStorage.setItem('mode', value);
		} catch {
			// storage blocked (e.g. private mode): it still works for this visit
		}
	}

	onMount(() => {
		try {
			const saved = localStorage.getItem('mode');
			if (saved === 'light' || saved === 'dark') mode = saved;
		} catch {
			// storage blocked: System
		}
		// on System, follow the device when it switches (e.g. at sunset)
		const media = matchMedia('(prefers-color-scheme: dark)');
		const follow = () => mode === 'system' && applyMode('system');
		media.addEventListener('change', follow);
		return () => media.removeEventListener('change', follow);
	});

	// Switch the page right away, then save to the profile (src/routes/theme).
	// If the save fails, go back to the saved theme. Re-running just the
	// layout's load keeps its data.theme in step without reloading the page.
	/** @param {string} id */
	async function pick(id) {
		if (savingTheme) return;
		savingTheme = id;
		document.documentElement.dataset.theme = id;
		try {
			const res = await fetch('/theme', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ theme: id })
			});
			if (!res.ok) document.documentElement.dataset.theme = theme;
			await invalidate('app:theme');
		} catch {
			// offline / server down: go back to the saved theme
			document.documentElement.dataset.theme = theme;
		} finally {
			savingTheme = null;
		}
	}
</script>

<Popover {open} onOpenChange={(e) => (open = e.open)} positioning={{ placement: 'bottom-end' }}>
	<Tip text="Theme, light or dark">
		<Popover.Trigger class="btn-icon hover:preset-tonal {className}" aria-label="Appearance">
			<Palette class="size-5" />
		</Popover.Trigger>
	</Tip>
	<Portal>
		<!-- z-50!, like the task menu and date picker: Zag sets the positioner's z-index
		     inline, so without ! the class is ignored and the sticky header covers it -->
		<Popover.Positioner class="z-50!">
			<!-- All the themes don't fit a phone screen, so the grid scrolls. One step
			     off the page background, with a border, so it stands out from it. -->
			<Popover.Content
				class="max-h-[70vh] w-72 max-w-[calc(100vw-2rem)] overflow-y-auto card border border-surface-300-700 preset-filled-surface-100-900 px-3 pb-3 shadow-xl"
			>
				<!-- Title, ✕ and Light / Dark / System stay pinned while the theme grid
				     scrolls under them. The same fill as the pop-up, so themes don't show
				     through. The pop-up has no top padding (the bar has it), so the bar
				     pins flush to the top edge with no gap; -mx reaches it to the sides. -->
				<div class="sticky top-0 z-10 -mx-3 mb-3 bg-surface-100-900 px-3 pt-3 pb-1">
					<!-- every dialog and pop-up gets a ✕ top right -->
					<div class="mb-2 flex items-start justify-between gap-2">
						<Popover.Title class="text-base font-semibold">Appearance</Popover.Title>
						<Popover.CloseTrigger class="-mt-1 -mr-1 btn-close" aria-label="Close">
							<X class="size-4" />
						</Popover.CloseTrigger>
					</div>
					<!-- Skeleton's segmented control: a radio group (arrow keys move
				     between options) with a highlight that slides to the pick, in the
				     theme's primary color. Words, not sun and moon icons. -->
					<SegmentedControl
						value={mode}
						onValueChange={(details) => pickMode(/** @type {Mode} */ (details.value))}
					>
						<SegmentedControl.Label class="sr-only">Light or dark</SegmentedControl.Label>
						<SegmentedControl.Control class="w-full gap-1 p-1">
							<SegmentedControl.Indicator class="preset-accent" />
							{#each MODES as option (option.value)}
								<SegmentedControl.Item value={option.value} class="btn-sm">
									<SegmentedControl.ItemText class="data-[state=checked]:text-on-accent">
										{option.label}
									</SegmentedControl.ItemText>
									<SegmentedControl.ItemHiddenInput />
								</SegmentedControl.Item>
							{/each}
						</SegmentedControl.Control>
					</SegmentedControl>
				</div>
				<h3 class="mb-2 text-sm font-semibold">Color theme</h3>
				{#if !signedIn}
					<p class="text-sm">
						<a href={resolve('/login')} class="underline">Sign in</a> to pick a color theme; it's saved
						to your account.
					</p>
				{:else}
					<!-- Key for the moon / sun on the swatches, once for both sections -->
					<p class="mb-1 flex items-center gap-1 text-xs text-muted">
						<Moon class="size-3" aria-hidden="true" /> best in dark
						<span aria-hidden="true">·</span>
						<Sun class="size-3" aria-hidden="true" /> best in light
					</p>
					<!-- The app's own themes first, then Skeleton's -->
					{#each THEME_GROUPS as group (group.label)}
						<h4 class="mt-2 mb-1 text-xs font-semibold tracking-wide text-muted uppercase">
							{group.label}
						</h4>
						<!-- Each swatch carries its own data-theme, so its dots show that
						     theme's primary, secondary and tertiary colors whatever the page
						     is in. -->
						<ul class="grid grid-cols-3 gap-1" aria-busy={!!savingTheme}>
							{#each group.themes as option (option.id)}
								<li>
									<button
										type="button"
										aria-pressed={theme === option.id}
										disabled={!!savingTheme}
										class="relative flex w-full flex-col items-center gap-1 rounded-container p-2 hover:preset-tonal disabled:cursor-wait aria-pressed:ring-2 aria-pressed:ring-accent"
										onclick={() => pick(option.id)}
									>
										{#if savingTheme === option.id}
											<!-- Top-right corner of the swatch being saved -->
											<span class="absolute top-1 right-1">
												<Spinner label="Saving theme" class="size-3 text-muted" />
											</span>
										{/if}
										<span data-theme={option.id} class="flex" aria-hidden="true">
											<span class="size-4 rounded-full bg-primary-500"></span>
											<span class="-ml-1 size-4 rounded-full bg-secondary-500"></span>
											<span class="-ml-1 size-4 rounded-full bg-tertiary-500"></span>
										</span>
										<span class="text-xs">{option.label}</span>
										<!-- The mode this theme is designed for, top-left (the saving
										     spinner uses top-right) -->
										{#if option.best}
											{@const ModeIcon = option.best === 'dark' ? Moon : Sun}
											<span class="absolute top-1 left-1 text-muted">
												<ModeIcon class="size-3" aria-hidden="true" />
												<span class="sr-only">Best in {option.best} mode</span>
											</span>
										{/if}
									</button>
								</li>
							{/each}
						</ul>
					{/each}
				{/if}
			</Popover.Content>
		</Popover.Positioner>
	</Portal>
</Popover>
