<script>
	import Welcome from '$lib/components/Home/Welcome.svelte';
	import SearchForm from '$lib/components/SearchForm.svelte';
	import { pageTitle } from '$lib/title';
	import { resolve } from '$app/paths';
	import { ArrowRight, Library, Swords } from '@lucide/svelte';
	import { CONCEPTS } from '$lib/data/library';

	let { data } = $props();
</script>

<svelte:head>
	<title>{pageTitle()}</title>
</svelte:head>

<!-- Signed in: straight to the search. Signed out: what the app is (Welcome). -->
<main class="mx-auto flex max-w-3xl flex-col px-4 py-6 sm:p-6">
	{#if data.user}
		<section class="page-enter flex flex-col gap-6">
			<header class="flex flex-col gap-1">
				<h1 class="h2">Hi, {data.user.name.split(' ')[0]}</h1>
				<p class="text-muted">Whose games are we looking at?</p>
			</header>

			{#if data.chessUsername}
				<!-- "This is me": straight back to their own games -->
				<a
					href={resolve('/u/[username]/today', { username: data.chessUsername })}
					class="flex items-center gap-4 card preset-accent-soft p-5 transition-transform hover:-translate-y-0.5"
				>
					<Swords class="size-6 shrink-0" aria-hidden="true" />
					<div class="flex min-w-0 flex-1 flex-col">
						<span class="font-semibold">Your games: {data.chessUsername}</span>
						<span class="text-sm">Today’s session, your cards and openings</span>
					</div>
					<ArrowRight class="size-5 shrink-0" aria-hidden="true" />
				</a>
			{/if}

			<div class="card preset-filled-surface-100-900 p-5 sm:p-6">
				<SearchForm autofocus={!data.chessUsername} />
			</div>

			<a
				href={resolve('/library')}
				class="flex items-center gap-4 card border border-surface-200-800 p-5 transition-colors hover:preset-tonal"
			>
				<Library class="size-6 shrink-0 text-accent-icon" aria-hidden="true" />
				<div class="flex flex-col gap-1">
					<h2 class="h5">The library</h2>
					<p class="text-sm text-muted">
						{CONCEPTS.length} ideas every player should know, with examples, puzzles and a quiz.
					</p>
				</div>
			</a>
		</section>
	{:else}
		<Welcome />
	{/if}
</main>
