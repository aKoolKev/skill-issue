<script lang="ts">
	// The Library's Openings & defences: the openings worth knowing first, grouped by who plays
	// them, each on a small board after its main moves with the idea behind it, and a link to
	// practise it in the opening drill. Data: $lib/data/openingGuide.ts.
	import { Chess } from 'chess.js';
	import { resolve } from '$app/paths';
	import { Target } from '@lucide/svelte';
	import Board from '$lib/components/Board.svelte';
	import PinControls from '$lib/components/PinControls.svelte';
	import { pins } from '$lib/pins.svelte';
	import { GROUPS, OPENINGS, type GuideGroup, type GuideOpening } from '$lib/data/openingGuide';

	let { query = '' }: { query?: string } = $props();

	// The position after the main moves, and the last move to highlight
	function position(o: GuideOpening) {
		const chess = new Chess();
		let last: [string, string] | undefined;
		for (const san of o.moves.split(' ')) {
			const m = chess.move(san);
			last = [m.from, m.to];
		}
		return { fen: chess.fen(), last };
	}
	// 1.e4 e5 2.Nf3 Nc6: numbered the way books write it
	function numbered(moves: string) {
		return moves
			.split(' ')
			.map((san, i) => (i % 2 ? san : `${i / 2 + 1}.${san}`))
			.join(' ');
	}
	const drillHref = (o: GuideOpening) =>
		`${resolve('/tools/openings')}?${new URLSearchParams({ family: o.drill ?? '', color: GROUPS[o.group].side })}`;

	const groups = Object.entries(GROUPS) as [GuideGroup, (typeof GROUPS)[GuideGroup]][];
	const q = $derived(query.trim().toLowerCase());
	const matches = (o: GuideOpening) =>
		!q || `${o.name} ${o.idea} ${o.moves}`.toLowerCase().includes(q);
	// Pinned openings get their own section at the top, in the order you arranged them
	const pinned = $derived(
		pins
			.list('openings')
			.flatMap((id) => OPENINGS.filter((o) => o.id === id))
			.filter(matches)
	);
	const shown = (group: GuideGroup) =>
		OPENINGS.filter((o) => o.group === group && matches(o) && !pins.has('openings', o.id));
	const any = $derived(pinned.length > 0 || groups.some(([g]) => shown(g).length));
</script>

{#snippet card(o: GuideOpening)}
	{@const pos = position(o)}
	{@const side = GROUPS[o.group].side}
	<li class="flex flex-col gap-3 card preset-filled-surface-100-900 p-4">
		<div class="flex items-start gap-3">
			<div class="w-24 shrink-0 overflow-hidden rounded-base">
				<Board fen={pos.fen} lastMove={pos.last} orientation={side} coordinates={false} />
			</div>
			<div class="flex min-w-0 flex-1 flex-col gap-1">
				<div class="flex items-start justify-between gap-1">
					<h3 class="text-base font-semibold">{o.name}</h3>
					<PinControls scope="openings" id={o.id} name={o.name} class="-mt-1 -mr-2" />
				</div>
				<p class="font-mono text-xs text-muted">{numbered(o.moves)}</p>
			</div>
		</div>
		<p class="text-sm">{o.idea}</p>
		{#if o.drill}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved, plus a query -->
			<a href={drillHref(o)} class="mt-auto btn self-start preset-tonal btn-sm">
				<Target class="size-4" /> Drill it as {side === 'white' ? 'White' : 'Black'}
			</a>
		{/if}
	</li>
{/snippet}

{#if pinned.length}
	<section class="flex flex-col gap-3" aria-labelledby="group-pinned">
		<h2 id="group-pinned" class="h4">Pinned</h2>
		<ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
			{#each pinned as o (o.id)}{@render card(o)}{/each}
		</ul>
	</section>
{/if}
{#each groups as [group, info] (group)}
	{@const list = shown(group)}
	{#if list.length}
		<section class="flex flex-col gap-3" aria-labelledby="group-{group}">
			<div class="flex flex-col gap-0.5">
				<h2 id="group-{group}" class="h4">{info.label}</h2>
				<p class="text-sm text-muted">{info.about}</p>
			</div>
			<ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
				{#each list as o (o.id)}
					{@render card(o)}
				{/each}
			</ul>
		</section>
	{/if}
{/each}
{#if !any}
	<p class="card preset-filled-surface-100-900 p-5 text-muted">Nothing matches “{query}”.</p>
{/if}
