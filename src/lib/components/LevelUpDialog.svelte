<script lang="ts">
	import { Dialog, Portal } from '@skeletonlabs/skeleton-svelte';
	import { Crown, PartyPopper } from '@lucide/svelte';
	import { player } from '$lib/player.svelte';
	import { boardTheme, pickBoard, pickPieces } from '$lib/boardTheme.svelte';
	import { rankOf, unlocksBetween } from '$lib/ranks';
	import BoardSwatch from './BoardSwatch.svelte';
	import PieceSwatch from './PieceSwatch.svelte';
	import Confetti from './Confetti.svelte';
	import { play } from '$lib/sound.svelte';

	// The celebration when an answer reaches a new level (player.levelUp): confetti, the level,
	// a new rank if there is one, and any board colors it unlocked, ready to try.
	const up = $derived(player.levelUp);
	const unlocks = $derived(up ? unlocksBetween(up.from, up.to) : null);

	const close = () => (player.levelUp = null);

	// A fanfare as it opens
	$effect(() => {
		if (up) play.levelUp();
	});
</script>

<Dialog open={Boolean(up)} onOpenChange={(d) => !d.open && close()}>
	<Portal>
		<Dialog.Backdrop class="fixed inset-0 z-50 bg-surface-50-950/60 backdrop-blur-xs" />
		<Dialog.Positioner class="fixed inset-0 z-50 flex items-center justify-center p-4">
			<Dialog.Content
				class="relative flex w-full max-w-sm flex-col items-center gap-4 card preset-filled-surface-100-900 p-6 text-center shadow-2xl"
			>
				{#if up && unlocks}
					{#key up.to}
						<Confetti />
					{/key}
					<span class="flex size-16 items-center justify-center rounded-full preset-accent">
						<PartyPopper class="size-8" aria-hidden="true" />
					</span>
					<div class="flex flex-col gap-1">
						<Dialog.Title class="h2">Level {up.to}!</Dialog.Title>
						<Dialog.Description class="text-muted">
							{#if unlocks.rank}
								You’re now a <strong class="text-surface-950-50">{unlocks.rank.title}</strong>.
							{:else}
								Still a {rankOf(up.to).title}, and getting better.
							{/if}
						</Dialog.Description>
					</div>
					{#if unlocks.rank}
						<span class="badge flex items-center gap-1.5 preset-accent-soft">
							<Crown class="size-4" aria-hidden="true" /> New rank
						</span>
					{/if}
					{#if unlocks.boards.length || unlocks.pieces.length}
						<div class="flex w-full flex-col gap-2 border-t border-surface-200-800 pt-4">
							<p class="text-sm font-semibold">Unlocked</p>
							{#each unlocks.boards as board (board.id)}
								<div class="flex items-center gap-3 text-left">
									<BoardSwatch {board} class="size-10" />
									<span class="flex-1">{board.label} board</span>
									<button
										type="button"
										class="btn-secondary btn-sm"
										disabled={boardTheme.id === board.id}
										onclick={() => pickBoard(board.id)}
									>
										{boardTheme.id === board.id ? 'In use' : 'Use it'}
									</button>
								</div>
							{/each}
							{#each unlocks.pieces as set (set.id)}
								<div class="flex items-center gap-3 text-left">
									<PieceSwatch id={set.id} class="h-10 w-14" />
									<span class="flex-1">{set.label} pieces</span>
									<button
										type="button"
										class="btn-secondary btn-sm"
										disabled={boardTheme.pieces === set.id}
										onclick={() => pickPieces(set.id)}
									>
										{boardTheme.pieces === set.id ? 'In use' : 'Use it'}
									</button>
								</div>
							{/each}
						</div>
					{/if}
					<Dialog.CloseTrigger class="btn w-full preset-accent">Keep going</Dialog.CloseTrigger>
				{/if}
			</Dialog.Content>
		</Dialog.Positioner>
	</Portal>
</Dialog>
