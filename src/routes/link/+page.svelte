<script lang="ts">
	import { page } from '$app/state';
	import LinkForm from '$lib/components/LinkForm.svelte';
	import { pageTitle } from '$lib/title';

	// Link (or change) the chess account the app reviews. Right after sign-up this is where home
	// sends you, since everything else is built from your games.
	const current = $derived(page.data.chessUsername as string | null);
</script>

<svelte:head>
	<title>{pageTitle('Link your chess account')}</title>
</svelte:head>

<main class="page-enter mx-auto flex max-w-xl flex-col gap-6 px-4 py-6 sm:p-6">
	<header class="flex flex-col gap-2">
		<h1 class="h2">{current ? 'Change your chess account' : 'Link your chess account'}</h1>
		<p class="text-muted">
			Skill Issue reads your recent games, has Stockfish find the moves that lost them, and turns
			those into cards you drill until you stop making them. Your games are public, so all it needs
			is your username.
		</p>
	</header>
	<div class="card preset-filled-surface-100-900 p-5 sm:p-6">
		{#key current}
			<LinkForm {current} />
		{/key}
	</div>
	{#if current}
		<p class="text-sm text-muted">
			Progress on your current account stays saved, and comes back if you link it again.
		</p>
	{/if}
</main>
