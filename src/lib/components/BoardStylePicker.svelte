<script lang="ts">
	import { Check, Lock } from '@lucide/svelte';
	import { boardTheme, pickBoard, pickPieces } from '$lib/boardTheme.svelte';
	import { BOARDS, PIECE_SETS, unlocked } from '$lib/ranks';
	import BoardSwatch from './BoardSwatch.svelte';
	import PieceSwatch from './PieceSwatch.svelte';

	// Every board color and piece set: the unlocked ones to pick from, the rest with the level that
	// unlocks them. In Rank & rewards (Rewards.svelte) and on the profile page. The pick is kept
	// on this device ($lib/boardTheme.svelte.ts) and used on every board.
	let { level }: { level: number } = $props();
	// Unique heading ids, in case two pickers are ever on one page
	const uid = $props.id();
</script>

<div class="flex flex-col gap-5">
	<section class="flex flex-col gap-2" aria-labelledby="{uid}-boards">
		<h3 id="{uid}-boards" class="text-sm font-semibold">Board colors</h3>
		<div class="grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-2">
			{#each BOARDS as board (board.id)}
				{@const open = unlocked(board, level)}
				{@const inUse = boardTheme.id === board.id}
				<button
					type="button"
					class="flex flex-col items-center gap-1.5 rounded-base border p-2 text-sm transition-colors {inUse
						? 'border-primary-500 preset-accent-soft'
						: 'border-surface-200-800 hover:preset-tonal'} disabled:cursor-not-allowed"
					disabled={!open}
					aria-pressed={inUse}
					onclick={() => pickBoard(board.id)}
				>
					<span class="relative">
						<BoardSwatch {board} class="size-14 {open ? '' : 'opacity-40 grayscale'}" />
						{#if !open}
							<Lock class="absolute inset-0 m-auto size-5" aria-hidden="true" />
						{:else if inUse}
							<Check
								class="absolute -top-1 -right-1 size-5 rounded-full preset-accent p-0.5"
								aria-hidden="true"
							/>
						{/if}
					</span>
					<span class="font-medium">{board.label}</span>
					<span class="text-xs text-muted"
						>{open ? (inUse ? 'In use' : 'Unlocked') : `Level ${board.level}`}</span
					>
				</button>
			{/each}
		</div>
	</section>

	<section class="flex flex-col gap-2" aria-labelledby="{uid}-pieces">
		<h3 id="{uid}-pieces" class="text-sm font-semibold">Piece sets</h3>
		<div class="grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-2">
			{#each PIECE_SETS as set (set.id)}
				{@const open = unlocked(set, level)}
				{@const inUse = boardTheme.pieces === set.id}
				<button
					type="button"
					class="flex flex-col items-center gap-1.5 rounded-base border p-2 text-sm transition-colors {inUse
						? 'border-primary-500 preset-accent-soft'
						: 'border-surface-200-800 hover:preset-tonal'} disabled:cursor-not-allowed"
					disabled={!open}
					aria-pressed={inUse}
					onclick={() => pickPieces(set.id)}
				>
					<span class="relative">
						<PieceSwatch id={set.id} class="h-14 w-20 {open ? '' : 'opacity-40 grayscale'}" />
						{#if !open}
							<Lock class="absolute inset-0 m-auto size-5" aria-hidden="true" />
						{:else if inUse}
							<Check
								class="absolute -top-1 -right-1 size-5 rounded-full preset-accent p-0.5"
								aria-hidden="true"
							/>
						{/if}
					</span>
					<span class="font-medium">{set.label}</span>
					<span class="text-xs text-muted"
						>{open ? (inUse ? 'In use' : 'Unlocked') : `Level ${set.level}`}</span
					>
				</button>
			{/each}
		</div>
		<p class="text-xs text-muted">
			From Lichess’s open-source collection: {PIECE_SETS.map(
				(set) => `${set.label} by ${set.author} (${set.license})`
			).join(' · ')}.
		</p>
	</section>
</div>
