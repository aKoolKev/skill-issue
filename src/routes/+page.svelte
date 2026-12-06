<script>
	import Welcome from '$lib/components/Home/Welcome.svelte';
	import LinkForm from '$lib/components/LinkForm.svelte';
	import { pageTitle } from '$lib/title';

	let { data } = $props();
</script>

<svelte:head>
	<title>{pageTitle()}</title>
</svelte:head>

<!-- Signed out: the Welcome page. Signed in with an account linked, home is its Today page
     (+page.server.js), so here it's signed in without one: ask for it. -->
<main class="mx-auto flex max-w-3xl flex-col px-4 py-6 sm:p-6">
	{#if data.user}
		<section class="page-enter mx-auto flex w-full max-w-xl flex-col gap-6">
			<header class="flex flex-col gap-2">
				<h1 class="h2">Hi, {data.user.name.split(' ')[0]}</h1>
				<p class="text-muted">
					Link your chess account to get started. Skill Issue reads your recent games, has Stockfish
					find the moves that lost them, and turns those into cards you drill until you stop making
					them. Your games are public, so all it needs is your username.
				</p>
			</header>
			<div class="card preset-filled-surface-100-900 p-5 sm:p-6">
				<LinkForm />
			</div>
		</section>
	{:else}
		<Welcome />
	{/if}
</main>
