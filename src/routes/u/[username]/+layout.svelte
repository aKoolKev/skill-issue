<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { Avatar, SegmentedControl } from '@skeletonlabs/skeleton-svelte';
	import {
		BookOpen,
		CalendarCheck,
		Cloud,
		CloudOff,
		ExternalLink,
		UserCheck,
		UserRound,
		HardDrive,
		Sparkles,
		X,
		Flame,
		Layers,
		LoaderCircle,
		RotateCw
	} from '@lucide/svelte';
	import { currentStreak } from '$lib/daily';
	import { player } from '$lib/player.svelte';
	import { flushSynced } from '$lib/sync';
	import LevelBar from '$lib/components/LevelBar.svelte';
	import { parsePlayer, SOURCES } from '$lib/source';
	import { sendJson } from '$lib/api';
	import { invalidate } from '$app/navigation';
	import { TIME_CONTROLS, type TimeControl } from '$lib/timeControl';
	import SearchForm from '$lib/components/SearchForm.svelte';

	let { children } = $props();

	const username = $derived(page.params.username ?? '');
	const signedIn = $derived(Boolean(page.data.user));
	// "name@lichess" → name, on Lichess
	const who = $derived(parsePlayer(username));
	const site = $derived(SOURCES[who.source].label);

	// "This is me": saved on the profile; opening the app then comes straight here (/api/me)
	const isMe = $derived(page.data.chessUsername === username.toLowerCase());
	let savingMe = $state(false);

	let retrying = $state(false);
	async function retry() {
		retrying = true;
		await player.retryMissing();
		retrying = false;
	}
	async function setMe(chessUsername: string | null) {
		savingMe = true;
		await sendJson('/api/me', 'PUT', { chessUsername });
		await invalidate('app:me');
		savingMe = false;
	}
	// Before opening the player, so the first load already merges the account's copy
	$effect.pre(() => {
		player.setSignedIn(signedIn);
	});
	$effect(() => {
		player.open(username);
	});

	const streak = $derived(currentStreak(player.streak));
	const tabs = $derived([
		{
			label: 'Today',
			href: resolve('/u/[username]/today', { username }),
			icon: CalendarCheck,
			active: /\/today/.test(page.url.pathname)
		},
		{
			label: 'Openings',
			href: resolve('/u/[username]', { username }),
			icon: BookOpen,
			active: !/\/(blunders|review|today)/.test(page.url.pathname)
		},
		{
			label: 'Blunders',
			href: resolve('/u/[username]/blunders', { username }),
			icon: Layers,
			active: /\/(blunders|review)/.test(page.url.pathname)
		}
	]);

	const RATINGS = TIME_CONTROLS;
	const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

	// The picker offers the time controls they've played (most played first), then All
	const timeControls = $derived<TimeControl[]>([
		...TIME_CONTROLS.filter((tc) => player.timeControlCounts[tc]).sort(
			(a, b) => player.timeControlCounts[b] - player.timeControlCounts[a]
		),
		'all'
	]);
	const gamesLabel = $derived(
		player.timeControl === 'all'
			? `${player.games.length} recent games`
			: `${player.games.length} ${player.timeControl} games`
	);
</script>

<svelte:head>
	<title>{player.profile?.username ?? who.username} · Skill Issue</title>
</svelte:head>

<main class="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-6">
	{#if player.status === 'missing'}
		<section class="flex max-w-lg flex-col gap-4 card preset-filled-surface-100-900 p-5">
			<h1 class="h4">No {site} player called “{who.username}”</h1>
			<p class="text-muted">Check the spelling and try again.</p>
			<SearchForm />
		</section>
	{:else if player.status === 'error'}
		<section
			class="flex max-w-lg flex-col items-start gap-3 card preset-filled-surface-100-900 p-5"
		>
			<h1 class="h4">Couldn’t load {who.username}</h1>
			<p class="text-muted">{player.error}. {site} may be busy; try again in a moment.</p>
			<button type="button" class="btn preset-accent" onclick={() => player.open(username)}>
				<RotateCw class="size-4" /> Try again
			</button>
		</section>
	{:else}
		<!-- Who this is, their ratings, and how many games are loaded -->
		<header class="flex flex-wrap items-center gap-4">
			<Avatar class="size-14 shrink-0">
				{#if player.profile?.avatar}
					<Avatar.Image src={player.profile.avatar} alt="" />
				{/if}
				<Avatar.Fallback>{who.username.slice(0, 2).toUpperCase()}</Avatar.Fallback>
			</Avatar>
			<div class="flex min-w-0 flex-1 flex-col gap-1">
				<h1 class="flex flex-wrap items-center gap-2 h3">
					{#if player.profile?.title}
						<span class="badge preset-accent text-xs">{player.profile.title}</span>
					{/if}
					{player.profile?.username ?? username}
					{#if player.profile}
						<!-- eslint-disable svelte/no-navigation-without-resolve -- chess.com or Lichess, not this app -->
						<a
							href={player.profile.url}
							target="_blank"
							rel="noreferrer"
							class="btn-icon btn-icon-sm hover:preset-tonal"
							aria-label="Open profile on {site}"><ExternalLink class="size-4" /></a
						>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					{/if}
				</h1>
				<div class="flex flex-wrap gap-2 text-sm">
					{#each RATINGS as kind (kind)}
						{#if player.ratings[kind]}
							<span class="badge preset-tonal capitalize">{kind} {player.ratings[kind]}</span>
						{/if}
					{/each}
					{#if streak}
						<span class="badge flex items-center gap-1 bg-warning-500/15">
							<Flame class="size-3.5" />
							{streak}-day streak
						</span>
					{/if}
					{#if player.xp}
						<LevelBar xp={player.xp} compact />
					{/if}
					{#if signedIn && player.profile}
						{#if isMe}
							<span class="badge flex items-center gap-1 preset-accent-soft">
								<UserCheck class="size-3.5" aria-hidden="true" /> You
							</span>
							<button
								type="button"
								class="btn-ghost btn-sm"
								disabled={savingMe}
								onclick={() => setMe(null)}>Not you?</button
							>
						{:else}
							<button
								type="button"
								class="btn-secondary btn-sm"
								disabled={savingMe}
								onclick={() => setMe(username)}
							>
								<UserRound class="size-4" aria-hidden="true" /> This is me
							</button>
						{/if}
					{/if}
				</div>
			</div>
			<p class="flex w-full items-center gap-2 text-sm text-muted sm:w-auto" aria-live="polite">
				{#if player.status === 'loading'}
					<LoaderCircle class="size-4 animate-spin" />
					{player.loadingLabel}
					{#if player.games.length}· {player.games.length} games{/if}
				{:else if player.job}
					<LoaderCircle class="size-4 animate-spin" />
					Checking games for blunders · {player.job.done} of {player.job.total}
				{:else if player.status === 'ready'}
					{gamesLabel}
				{/if}
			</p>
		</header>

		<!-- Part of the load failed even after retries (rate limits, a dropped connection): what did
		     load is shown, and Retry fetches just the rest (player.retryMissing) -->
		{#if player.missing.length && player.status === 'ready'}
			<div
				class="flex flex-wrap items-center gap-3 card bg-warning-500/15 py-2 pr-2 pl-4 text-sm"
				role="status"
			>
				<CloudOff class="size-4 shrink-0 text-tint-warning" aria-hidden="true" />
				<p class="min-w-0 flex-1">
					Couldn’t load {player.missingLabel}, which may be busy. Showing the games that did load.
				</p>
				<button type="button" class="btn-secondary btn-sm" disabled={retrying} onclick={retry}>
					<RotateCw class="size-4 {retrying ? 'animate-spin' : ''}" aria-hidden="true" />
					Retry
				</button>
			</div>
		{/if}

		<!-- New losses checked in the background (player.checkNew), until dismissed -->
		{#if player.autoChecked}
			<div
				class="flex items-center gap-3 card preset-filled-surface-100-900 py-2 pr-2 pl-4 text-sm"
				role="status"
			>
				<Sparkles class="size-4 shrink-0 text-accent-icon" aria-hidden="true" />
				<p class="flex-1">
					{plural(player.autoChecked.games, 'new game')} checked,
					{player.autoChecked.cards
						? `${plural(player.autoChecked.cards, 'new card')} ready to practice.`
						: 'no new blunders.'}
				</p>
				<button
					type="button"
					class="btn-close"
					aria-label="Dismiss"
					onclick={() => (player.autoChecked = null)}><X class="size-4" /></button
				>
			</div>
		{/if}

		<!-- Which games every tab looks at; remembered on this device (player.pickTimeControl) -->
		{#if timeControls.length > 2}
			<SegmentedControl
				value={player.timeControl}
				onValueChange={(details) => player.pickTimeControl(details.value as TimeControl)}
			>
				<SegmentedControl.Label class="sr-only">Time control</SegmentedControl.Label>
				<SegmentedControl.Control class="gap-1 self-start p-1">
					<SegmentedControl.Indicator class="preset-accent" />
					{#each timeControls as tc (tc)}
						<SegmentedControl.Item value={tc} class="btn-sm">
							<SegmentedControl.ItemText class="capitalize data-[state=checked]:text-on-accent">
								{tc}
							</SegmentedControl.ItemText>
							<SegmentedControl.ItemHiddenInput />
						</SegmentedControl.Item>
					{/each}
				</SegmentedControl.Control>
			</SegmentedControl>
		{/if}

		<nav class="flex gap-1 border-b border-surface-200-800" aria-label="Sections">
			{#each tabs as tab (tab.label)}
				<a
					href={tab.href}
					aria-current={tab.active ? 'page' : undefined}
					class="-mb-px flex items-center gap-1.5 border-b-2 border-transparent px-2 py-2 text-sm font-medium whitespace-nowrap text-muted hover:text-surface-950-50 aria-[current=page]:border-primary-500 aria-[current=page]:text-surface-950-50 min-[380px]:px-3 min-[380px]:text-base sm:gap-2 sm:px-4"
				>
					<tab.icon class="size-4" />
					{tab.label}
				</a>
			{/each}
		</nav>

		{@render children()}

		<!-- Where this player's cards and progress are kept (player.persist, $lib/sync.ts) -->
		<p class="flex items-center gap-2 text-sm text-muted">
			{#if signedIn}
				<Cloud class="size-4 shrink-0" aria-hidden="true" />
				Progress is saved to your account, on every device you sign in on.
			{:else}
				<HardDrive class="size-4 shrink-0" aria-hidden="true" />
				<span>
					Progress is saved in this browser only.
					<a class="anchor" href={resolve('/login')}>Sign in</a> to keep it across devices.
				</span>
			{/if}
		</p>
	{/if}
</main>

<!-- Send saves still waiting to go to the account before the tab closes -->
<svelte:window onpagehide={flushSynced} />
