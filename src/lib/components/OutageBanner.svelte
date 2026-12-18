<script lang="ts">
	import { RefreshCw, TriangleAlert, X } from '@lucide/svelte';
	import { outages } from '$lib/outages.svelte';
	import { SERVICES } from '$lib/services';
	import { APP_NAME } from '$lib/title';

	// Says when chess.com or Lichess is down or slow, so a page that won't load isn't blamed on
	// the app ($lib/outages.svelte.ts). One line per service, under the header.
</script>

{#if outages.problems.length}
	<div class="mx-auto flex max-w-5xl flex-col gap-2 px-4 pt-4" role="status">
		{#each outages.problems as { id, health } (id)}
			{@const service = SERVICES[id]}
			<div class="flex items-start gap-3 card bg-warning-500/15 p-3 text-sm">
				<TriangleAlert class="mt-0.5 size-5 shrink-0 text-tint-warning" aria-hidden="true" />
				<p class="flex-1">
					<strong>{service.name}</strong>
					{health === 'down' ? 'isn’t answering right now' : 'is slow right now'}, so {service.affects}.
					<span class="text-muted">That’s on their side; {APP_NAME} itself is fine.</span>
				</p>
				<button
					type="button"
					class="btn shrink-0 btn-sm hover:preset-tonal"
					aria-label="Check again"
					disabled={outages.checking}
					onclick={() => outages.check(true)}
				>
					<RefreshCw class="size-4 {outages.checking ? 'animate-spin' : ''}" aria-hidden="true" />
					<span class="hidden sm:inline">Check again</span>
				</button>
				<button
					type="button"
					class="btn-close size-8"
					aria-label="Hide this notice"
					onclick={() => outages.dismiss(id)}><X class="size-4" /></button
				>
			</div>
		{/each}
	</div>
{/if}
