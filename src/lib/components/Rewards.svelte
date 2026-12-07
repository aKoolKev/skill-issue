<script lang="ts">
	import { Dialog, Portal, Switch } from '@skeletonlabs/skeleton-svelte';
	import { Check, Crown, Lock, Volume2, X } from '@lucide/svelte';
	import { setSound, sound } from '$lib/sound.svelte';
	import { boardTheme, pickBoard, pickPieces } from '$lib/boardTheme.svelte';
	import { BOARDS, nextRank, PIECE_SETS, rankOf, RANKS, unlocked } from '$lib/ranks';
	import { levelOf } from '$lib/xp';
	import BoardSwatch from './BoardSwatch.svelte';
	import PieceSwatch from './PieceSwatch.svelte';
	import LevelBar from './LevelBar.svelte';

	// The level bar, as a button that opens Rank & rewards: your rank, the ranks ladder, and the
	// board colors unlocked so far (pick one) or still to come. compact: the header's small bar.
	let { xp, compact = false }: { xp: number; compact?: boolean } = $props();

	const level = $derived(levelOf(xp).level);
	const rank = $derived(rankOf(level));
	const next = $derived(nextRank(level));
</script>

<Dialog>
	<Dialog.Trigger
		class="rounded-base text-left transition-opacity hover:opacity-80 {compact
			? 'tap-target'
			: 'w-full'}"
		aria-label="Level {level}, {rank.title}: open rank and rewards"
	>
		<LevelBar {xp} {compact} title={rank.title} />
	</Dialog.Trigger>
	<Portal>
		<Dialog.Backdrop class="fixed inset-0 z-50 bg-surface-50-950/60 backdrop-blur-xs" />
		<Dialog.Positioner
			class="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
		>
			<Dialog.Content
				class="flex max-h-[90dvh] w-full max-w-lg flex-col gap-5 overflow-y-auto card rounded-b-none preset-filled-surface-100-900 p-5 shadow-2xl sm:rounded-b-container"
			>
				<div class="flex items-start justify-between gap-3">
					<div class="flex flex-col gap-1">
						<Dialog.Title class="flex items-center gap-2 h4">
							<Crown class="size-5 text-accent-icon" aria-hidden="true" /> Rank & rewards
						</Dialog.Title>
						<Dialog.Description class="text-sm text-muted">
							Level {level} · {rank.title}.
							{#if next}Level {next.level} makes you a {next.title}.{:else}The top rank.{/if}
						</Dialog.Description>
					</div>
					<Dialog.CloseTrigger class="btn-close" aria-label="Close"
						><X class="size-4" /></Dialog.CloseTrigger
					>
				</div>

				<LevelBar {xp} />

				<section class="flex flex-col gap-2" aria-labelledby="boards-heading">
					<h3 id="boards-heading" class="text-sm font-semibold">Board colors</h3>
					<div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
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

				<section class="flex flex-col gap-2" aria-labelledby="pieces-heading">
					<h3 id="pieces-heading" class="text-sm font-semibold">Piece sets</h3>
					<div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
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

				<Switch
					class="flex items-center justify-between gap-3"
					checked={sound.on}
					onCheckedChange={(e) => setSound(e.checked)}
				>
					<Switch.Label class="flex items-center gap-2 text-sm font-semibold">
						<Volume2 class="size-4 text-accent-icon" aria-hidden="true" /> Sounds
					</Switch.Label>
					<Switch.Control>
						<Switch.Thumb />
					</Switch.Control>
					<Switch.HiddenInput />
				</Switch>

				<section class="flex flex-col gap-2" aria-labelledby="ranks-heading">
					<h3 id="ranks-heading" class="text-sm font-semibold">Ranks</h3>
					<ol class="flex flex-col gap-1 text-sm">
						{#each RANKS as r (r.level)}
							{@const reached = level >= r.level}
							<li
								class="flex items-center gap-3 rounded-base px-2 py-1.5 {r === rank
									? 'preset-accent-soft font-semibold'
									: reached
										? ''
										: 'text-muted'}"
							>
								<span class="w-16 text-xs text-muted tabular-nums">Level {r.level}</span>
								<span class="flex-1">{r.title}</span>
								{#if r === rank}<span class="text-xs">You</span>{:else if reached}<Check
										class="size-4 text-tint-success"
										aria-label="Reached"
									/>{/if}
							</li>
						{/each}
					</ol>
				</section>
			</Dialog.Content>
		</Dialog.Positioner>
	</Portal>
</Dialog>
