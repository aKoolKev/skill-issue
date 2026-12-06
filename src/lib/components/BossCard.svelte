<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { Progress } from '@skeletonlabs/skeleton-svelte';
	import { Skull, Swords, Trophy } from '@lucide/svelte';
	import type { Boss } from '$lib/bosses';
	import { byType, TYPES } from '$lib/tactics';

	// A weakness boss ($lib/bosses.ts): its health bar (cards not learned yet) and a way to fight
	// it, a review of just its cards. compact: one row, for the list of every boss.
	let { boss, compact = false }: { boss: Boss; compact?: boolean } = $props();

	const info = $derived(TYPES[boss.type]);
	const fightHref = $derived(
		resolve('/u/[username]/review', { username: page.params.username ?? '' }) +
			`?${byType(boss.type).query}`
	);
	const left = $derived(
		boss.defeated
			? `Defeated: all ${boss.total} learned`
			: `${boss.health} of ${boss.total} cards left to learn`
	);
</script>

{#snippet health(height: string)}
	<Progress value={boss.health} max={Math.max(1, boss.total)} class="w-full">
		<Progress.Label class="sr-only">{info.label} health: {left}</Progress.Label>
		<Progress.Track class={height}>
			<Progress.Range class="bg-error-500 transition-[width] duration-500" />
		</Progress.Track>
	</Progress>
{/snippet}

{#if compact}
	<li class="grid grid-cols-[1.25rem_8rem_1fr_auto] items-center gap-3 text-sm">
		{#if boss.defeated}
			<Trophy class="size-4 text-tint-success" aria-label="Defeated" />
		{:else}
			<Skull class="size-4 text-tint-error" aria-hidden="true" />
		{/if}
		<span class={boss.defeated ? 'text-muted line-through' : ''}>{info.label}</span>
		{@render health('h-2')}
		<span class="text-right text-xs text-muted tabular-nums">{boss.health}/{boss.total}</span>
	</li>
{:else}
	<div class="flex flex-col gap-3 card border border-error-500/40 p-4">
		<div class="flex items-start gap-3">
			<span class="flex size-10 shrink-0 items-center justify-center rounded-full preset-tonal">
				<Skull class="size-5 text-tint-error" aria-hidden="true" />
			</span>
			<div class="flex min-w-0 flex-1 flex-col">
				<p class="text-xs font-semibold tracking-wide text-muted uppercase">Current boss</p>
				<h3 class="text-lg font-semibold">{info.label}</h3>
				<p class="text-sm text-muted">{info.about}</p>
			</div>
		</div>
		{@render health('h-3')}
		<div class="flex flex-wrap items-center justify-between gap-2">
			<span class="text-sm text-muted">{left}</span>
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved, plus a query -->
			<a href={fightHref} class="btn-primary btn-sm">
				<Swords class="size-4" aria-hidden="true" /> Fight boss
			</a>
		</div>
	</div>
{/if}
