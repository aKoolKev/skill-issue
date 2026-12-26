<script lang="ts">
	import './layout.css';
	import { navigating, page } from '$app/state';
	import { afterNavigate, onNavigate, replaceState } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { CircleAlert, CircleCheck, Info, X } from '@lucide/svelte';
	import { Toast } from '@skeletonlabs/skeleton-svelte';
	import BottomNav from '$lib/components/BottomNav.svelte';
	import BackToTop from '$lib/components/BackToTop.svelte';
	import { onMount } from 'svelte';
	import { dev } from '$app/env';
	import { loadBoard } from '$lib/boardTheme.svelte';
	import { loadSound } from '$lib/sound.svelte';
	import { applyPreferences } from '$lib/preferences.svelte';
	import { hapticsEverywhere } from '$lib/haptics';
	import ThemePicker from '$lib/components/ThemePicker.svelte';
	import TopNav from '$lib/components/TopNav.svelte';
	import ShareApp from '$lib/components/ShareApp.svelte';
	import OutageBanner from '$lib/components/OutageBanner.svelte';
	import { outages } from '$lib/outages.svelte';
	import { APP_NAME } from '$lib/title';
	import { toaster } from '$lib/toaster';

	let { data, children } = $props();

	// The header's bottom border shows once the page has scrolled under it
	let scrollY = $state(0);
	let scrolled = $derived(scrollY > 0);

	// Each toast's icon and its color, by type (toaster.success / .error / .create = info)
	const TOAST_KINDS = {
		success: { icon: CircleCheck, color: 'text-tint-success' },
		error: { icon: CircleAlert, color: 'text-tint-error' },
		warning: { icon: CircleAlert, color: 'text-tint-warning' },
		info: { icon: Info, color: 'text-accent-icon' }
	};

	// The server renders the saved theme into <html data-theme> (see
	// hooks.server.js); this keeps it in step on later navigations, e.g. back to
	// the default after signing out.
	$effect(() => {
		document.documentElement.dataset.theme = data.theme;
	});

	// The board colors and the sound setting picked in Rank & rewards, on this device, and the
	// profile page's Preferences (text size, motion, links, haptics)
	onMount(() => {
		loadBoard();
		loadSound();
		applyPreferences();
	});
	// The start-up splash (app.html) fades out once the app runs, after showing for long enough
	// that it doesn't just flicker (none of that with reduced motion). A home-screen app is mostly
	// resumed, not reloaded, so coming back after AWAY_MS plays it again, as opening the app.
	const AWAY_MS = 30 * 60_000;
	onMount(() => {
		const first = document.getElementById('splash');
		if (!first) return;
		const html = document.documentElement;
		const copy = first.cloneNode(true) as HTMLElement;
		const still = () =>
			html.dataset.motion === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches;
		let timers: ReturnType<typeof setTimeout>[] = [];
		function fade(splash: HTMLElement, wait: number) {
			timers = [
				setTimeout(() => html.classList.add('splash-done'), wait),
				setTimeout(() => splash.remove(), wait + 400)
			];
		}
		fade(
			first,
			still() || html.dataset.splash === 'skip' ? 0 : Math.max(0, 900 - performance.now())
		);

		const homeScreen =
			matchMedia('(display-mode: standalone)').matches ||
			(navigator as Navigator & { standalone?: boolean }).standalone === true;
		let hiddenAt = 0;
		function onVisibility() {
			if (document.hidden) {
				hiddenAt = Date.now();
				return;
			}
			if (!hiddenAt || Date.now() - hiddenAt < AWAY_MS || still()) return;
			timers.forEach(clearTimeout);
			document.getElementById('splash')?.remove();
			const again = copy.cloneNode(true) as HTMLElement;
			delete html.dataset.splash;
			html.classList.remove('splash-done');
			document.body.prepend(again);
			fade(again, 900);
		}
		if (homeScreen) document.addEventListener('visibilitychange', onVisibility);
		return () => {
			timers.forEach(clearTimeout);
			document.removeEventListener('visibilitychange', onVisibility);
		};
	});
	// A tick on every button, menu item and nav tab on phones ($lib/haptics.ts)
	onMount(hapticsEverywhere);
	// Whether chess.com and Lichess are answering, for the banner under the header
	onMount(() => outages.start());

	// Page changes cross-fade (the View Transitions API, where the browser has it; layout.css
	// times it and turns it off with reduced motion). Not for a change of query or hash only.
	onNavigate((navigation) => {
		if (!document.startViewTransition) return;
		if (navigation.from?.url.pathname === navigation.to?.url.pathname) return;
		if (document.documentElement.dataset.motion === 'reduce') return;
		// Swiped here (SwipeAway.svelte): that's the animation
		if (document.querySelector('[data-flying]')) return;
		return new Promise((done) => {
			document.startViewTransition(async () => {
				done();
				await navigation.complete;
			});
		});
	});

	// Signing out reloads the whole page (so nothing of the account stays in memory) and lands on
	// /?signed-out (the signOut action, login/+page.server.js): say so once, then tidy the URL
	// Counts the page view for /admin ($lib/server/traffic.js): just the route id ("/library/[id]",
	// never the real path) and whether it started a visit. No cookie, no id. Not in dev, and not
	// for browsers that ask not to be tracked (Do Not Track, Global Privacy Control)
	afterNavigate(({ type }) => {
		if (dev || !page.route.id || page.route.id.startsWith('/admin')) return;
		const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
		if (nav.doNotTrack === '1' || nav.globalPrivacyControl) return;
		let visit = false;
		try {
			visit = type === 'enter' && !sessionStorage.getItem('counted');
			sessionStorage.setItem('counted', '1');
		} catch {
			// Storage blocked: count the view, not the visit
		}
		navigator.sendBeacon?.('/api/track', JSON.stringify({ route: page.route.id, visit }));
	});

	// (afterNavigate also runs on the first load, once the router is ready for replaceState)
	afterNavigate(() => {
		if (page.url.pathname !== '/' || !page.url.searchParams.has('signed-out')) return;
		toaster.success({ title: 'Signed out' });
		replaceState(resolve('/'), page.state);
	});
</script>

{#if navigating.to}
	<div class="nav-progress" role="progressbar" aria-label="Loading page"></div>
{/if}

<!-- Sticks to the top on every screen, with the page scrolling under it, so the theme picker and
     nav are always in reach. Its height is --header-h (layout.css): 56px on phones, 64px wider,
     plus the notch inset when installed. The bottom border only shows once the page has scrolled. -->
<svelte:window bind:scrollY />
<div
	class="sticky top-0 z-30 border-b bg-root pt-[env(safe-area-inset-top)] transition-colors {scrolled
		? 'border-surface-200-800'
		: 'border-transparent'}"
	data-covers="top"
>
	<header class="flex h-14 items-center justify-between gap-4 px-4 select-none md:h-16 md:px-6">
		<a href={resolve('/')} class="flex min-w-0 items-center gap-2" aria-label="{APP_NAME} home">
			<!-- Pixel art on a 16px grid: 32px keeps every pixel square -->
			<img src="/favicon.svg" alt="" class="size-8 shrink-0" />
			<span class="truncate text-lg leading-tight font-bold">{APP_NAME}</span>
		</a>
		<!-- The theme picker sits just left of Profile (or Sign in), which ends the row: where
		     people look for their account. Phones hide the tabs, so the picker keeps the corner. -->
		<TopNav>
			<ThemePicker theme={data.theme} signedIn={Boolean(data.user)} />
		</TopNav>
	</header>
</div>

<!-- room for the bottom nav on phones. At least the screen's height below the header, the page
     in the stretching row, so a short page still has its footer at the bottom of the screen -->
<div class="grid min-h-[calc(100dvh-var(--header-h))] grid-rows-[1fr_auto] pb-20 md:pb-0">
	<div class="min-w-0">
		<OutageBanner />
		{@render children()}
	</div>

	<!-- Who made what (Stockfish, the board, pieces, data) is on /credits; the footer only says the
	     app isn't chess.com's or Lichess's, since their names are all over it -->
	<footer class="border-t border-surface-200-800 px-4 py-6 text-center text-xs text-muted">
		<p>Not affiliated with chess.com or Lichess</p>
		<ShareApp class="mt-2 text-xs" />
		<p class="mt-1">
			<a class="anchor" href={resolve('/terms')}>Terms</a> ·
			<a class="anchor" href={resolve('/privacy')}>Privacy</a> ·
			<a class="anchor" href={resolve('/credits')}>Credits</a> ·
			<a class="anchor" href="https://github.com/aKoolKev/skill-issue" rel="noreferrer">Source</a>
		</p>
	</footer>
</div>

<BottomNav />
<BackToTop />

<!-- popups from $lib/toaster; Skeleton leaves toasts unstyled, so they're cards like the rest
     of the app. The text gets the full width (the ✕ sits in the corner), an icon says what kind
     it is, and an action like Undo goes on its own line under the text. -->
<Toast.Group {toaster}>
	{#snippet children(toast)}
		{@const kind = TOAST_KINDS[toast.type as keyof typeof TOAST_KINDS] ?? TOAST_KINDS.info}
		<Toast
			{toast}
			class="flex w-80 max-w-[calc(100vw-2rem)] items-start gap-3 card preset-filled-surface-100-900 p-3 shadow-xl"
		>
			<!-- Icon, title and ✕ all center on the title's first line (24px tall, leading-6) -->
			<span class="flex h-6 shrink-0 items-center">
				<kind.icon class="size-5 {kind.color}" aria-hidden="true" />
			</span>
			<div class="flex min-w-0 flex-1 flex-col items-start gap-2">
				<Toast.Message class="flex min-w-0 flex-col gap-0.5">
					<Toast.Title class="leading-6 font-semibold break-words">{toast.title}</Toast.Title>
					{#if toast.description}
						<Toast.Description class="text-sm leading-5 break-words text-muted">
							{toast.description}
						</Toast.Description>
					{/if}
				</Toast.Message>
				{#if toast.action}
					<Toast.ActionTrigger class="preset-tonal btn-sm">{toast.action.label}</Toast.ActionTrigger
					>
				{/if}
			</div>
			<!-- 36px ✕ pulled up 6px, so its middle lines up with the title's first line -->
			<Toast.CloseTrigger class="-mt-1.5 -mr-1.5 btn-close shrink-0" aria-label="Dismiss"
				><X class="size-4" /></Toast.CloseTrigger
			>
		</Toast>
	{/snippet}
</Toast.Group>
