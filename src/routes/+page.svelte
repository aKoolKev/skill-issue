<script>
	import Welcome from '$lib/components/Home/Welcome.svelte';
	import { pageTitle } from '$lib/title';
</script>

<svelte:head>
	<title>{pageTitle()}</title>
</svelte:head>

<!-- Signed out only: signed in, home is your own games (+page.server.js) -->
<main class="mx-auto flex max-w-3xl flex-col px-4 py-6 sm:p-6">
	<Welcome />
</main>
