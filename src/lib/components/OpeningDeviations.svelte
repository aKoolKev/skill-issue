<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { ChevronDown, LoaderCircle, Signpost } from '@lucide/svelte';
	import { Chess } from 'chess.js';
	import { numbered, signed, tally, type Color, type Game } from '$lib/games';
	import { slugify, type Book } from '$lib/openings';
	import { yourDeviations, type DeviationGroup } from '$lib/deviations';
	import Board from './Board.svelte';

	// Where you leave the opening book ($lib/deviations.ts): your own first moves out of every
	// named line, grouped, with the ones that cost you points first. Tap one to see the position,
	// your move (red) and the book's (green). Openings page.
	let { book, games, color }: { book: Book; games: Game[]; color: Color } = $props();

	/** Repeats are what's worth fixing: one-off deviations are mostly noise */
	const MIN_GAMES = 2;
	const SHOWN = 5;

	let groups = $state<DeviationGroup[] | null>(null);
	let open = $state<string | null>(null);

	// Building the book's move map takes a moment the first time, so it starts after the page
	// has drawn
	$effect(() => {
		const mine = games.filter((game) => game.color === color);
		groups = null;
		open = null;
		const timer = setTimeout(() => {
			groups = yourDeviations(book, mine)
				.filter((g) => g.games.length >= MIN_GAMES)
				.slice(0, SHOWN);
		}, 50);
		return () => clearTimeout(timer);
	});

	const uci = (fen: string, san: string) => {
		try {
			const move = new Chess(fen).move(san);
			return { from: move.from, to: move.to };
		} catch {
			return null;
		}
	};
	function arrows(group: DeviationGroup) {
		const out: { from: string; to: string; color: 'green' | 'red' }[] = [];
		for (const san of group.book.slice(0, 3)) {
			const m = uci(group.fen, san);
			if (m) out.push({ ...m, color: 'green' });
		}
		const played = uci(group.fen, group.played);
		if (played) out.push({ ...played, color: 'red' });
		return out;
	}
	const record = (group: DeviationGroup) => {
		const t = tally(group.games);
		return `${t.win}–${t.draw}–${t.loss}`;
	};
	const familyHref = (group: DeviationGroup) =>
		group.line
			? resolve('/u/[username]/openings/[color]/[family]', {
					username: page.params.username ?? '',
					color,
					family: slugify(group.line.family)
				})
			: null;
</script>

<section
	class="flex flex-col gap-3 card preset-filled-surface-100-900 p-4"
	aria-labelledby="leave-book-heading"
>
	<div class="flex items-start gap-3">
		<Signpost class="mt-0.5 size-5 shrink-0 text-accent-icon" aria-hidden="true" />
		<div class="flex flex-col gap-1">
			<h2 id="leave-book-heading" class="text-base font-bold">Where you leave the book</h2>
			<p class="text-sm text-muted">
				The moves where you leave known opening theory, again and again, and how those games went.
				Your move is red on the board, the book’s are green.
			</p>
		</div>
	</div>

	{#if groups === null}
		<p class="flex items-center gap-2 text-sm text-muted">
			<LoaderCircle class="size-4 animate-spin" aria-hidden="true" /> Checking your games against the
			book…
		</p>
	{:else if !groups.length}
		<p class="text-sm text-muted">
			No repeat deviations as {color === 'white' ? 'White' : 'Black'}: when you leave the book, it’s
			a different move each time, or your opponent leaves it first.
		</p>
	{:else}
		<ul class="flex flex-col gap-2">
			{#each groups as group (group.key)}
				{@const expanded = open === group.key}
				{@const href = familyHref(group)}
				<li class="rounded-base border border-surface-200-800">
					<button
						type="button"
						class="flex w-full items-center gap-3 rounded-base p-3 text-left hover:preset-tonal"
						aria-expanded={expanded}
						aria-controls="dev-{group.key}"
						onclick={() => (open = expanded ? null : group.key)}
					>
						<span class="flex min-w-0 flex-1 flex-col gap-0.5">
							<span class="font-mono font-semibold">{numbered(group.ply, group.played)}</span>
							<span class="truncate text-xs text-muted">
								{group.line?.name ?? 'Out of the book early'} · Book: {group.book
									.slice(0, 3)
									.join(', ')}
							</span>
						</span>
						<span class="flex shrink-0 flex-col items-end gap-0.5 text-sm">
							<span
								class="tabular-nums {group.points <= -0.5
									? 'text-danger'
									: group.points >= 0.5
										? 'text-tint-success'
										: 'text-muted'}">{signed(group.points)}</span
							>
							<span class="text-xs text-muted">{group.games.length} games</span>
						</span>
						<ChevronDown
							class="size-4 shrink-0 transition-transform {expanded ? 'rotate-180' : ''}"
							aria-hidden="true"
						/>
					</button>
					{#if expanded}
						<div id="dev-{group.key}" class="grid gap-3 p-3 pt-0 sm:grid-cols-[14rem_1fr]">
							<Board
								fen={group.fen}
								orientation={color}
								arrows={arrows(group)}
								class="overflow-hidden rounded-base"
							/>
							<div class="flex flex-col gap-2 text-sm">
								<p>
									You played <strong class="font-mono">{group.played}</strong> here in
									{group.games.length} games and went {record(group)} (win–draw–loss),
									<strong>{signed(group.points)}</strong> points against what your ratings expected.
								</p>
								<p>
									The book’s main moves here are <strong class="font-mono"
										>{group.book.slice(0, 3).join(', ')}</strong
									>{group.book.length > 3 ? ` (and ${group.book.length - 3} rarer ones)` : ''}.
									Learn one of them and you stay on known ground a move longer.
								</p>
								{#if href}
									<a {href} class="btn self-start preset-tonal btn-sm"
										>Study the {group.line?.family}</a
									>
								{/if}
							</div>
						</div>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</section>
