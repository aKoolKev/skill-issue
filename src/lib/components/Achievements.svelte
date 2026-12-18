<script lang="ts">
	import { Dialog, Portal, Progress } from '@skeletonlabs/skeleton-svelte';
	import {
		BookOpen,
		Crown,
		Flame,
		GraduationCap,
		Lock,
		ScrollText,
		Skull,
		Swords,
		Target,
		Trophy,
		X,
		Zap
	} from '@lucide/svelte';
	import { ACHIEVEMENTS, fraction, goalOf, type Achievement } from '$lib/achievements';
	import { player } from '$lib/player.svelte';

	// Achievements on Today: how many are earned, the closest one still locked, and a dialog with
	// all of them (earned ones with their date, locked ones with a progress bar).
	const ICONS: Record<string, typeof Trophy> = {
		right: Target,
		first: Target,
		combo: Zap,
		learned: GraduationCap,
		fight: Swords,
		boss: Skull,
		line: BookOpen,
		streak: Flame,
		quests: ScrollText,
		level: Crown
	};
	const iconOf = (a: Achievement) => ICONS[a.id.split('-')[0]] ?? Trophy;

	const progress = $derived(player.achievementProgress());
	const earned = $derived(player.trophies.earned);
	const count = $derived(ACHIEVEMENTS.filter((a) => earned[a.id]).length);
	// The locked ones closest to done, so there's always something in reach
	const next = $derived(
		ACHIEVEMENTS.filter((a) => !earned[a.id])
			.sort((a, b) => fraction(b, progress) - fraction(a, progress))
			.slice(0, 1)
	);
	// Earned first (newest first), then locked, closest first
	const all = $derived(
		[...ACHIEVEMENTS].sort(
			(a, b) =>
				(earned[b.id] ?? 0) - (earned[a.id] ?? 0) || fraction(b, progress) - fraction(a, progress)
		)
	);
	const date = (when: number) =>
		new Date(when).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
</script>

{#snippet row(a: Achievement, showDate: boolean)}
	{@const Icon = iconOf(a)}
	{@const when = earned[a.id]}
	{@const value = Math.min(a.value(progress), goalOf(a, progress))}
	<li class="flex items-center gap-3">
		<span
			class="flex size-10 shrink-0 items-center justify-center rounded-full {when
				? 'preset-accent'
				: 'preset-tonal'}"
		>
			{#if when}
				<Icon class="size-5" aria-hidden="true" />
			{:else}
				<Lock class="size-4 text-muted" aria-hidden="true" />
			{/if}
		</span>
		<div class="flex min-w-0 flex-1 flex-col gap-1">
			<div class="flex items-baseline justify-between gap-2">
				<span class="font-medium">{a.title}</span>
				<span class="shrink-0 text-xs text-muted tabular-nums">
					{when ? (showDate ? date(when) : 'Earned') : `${value}/${goalOf(a, progress)}`}
				</span>
			</div>
			<span class="text-sm text-muted">{a.about}</span>
			{#if !when}
				<Progress {value} max={goalOf(a, progress)}>
					<Progress.Track class="h-1">
						<Progress.Range class="bg-primary-500" />
					</Progress.Track>
				</Progress>
			{/if}
		</div>
	</li>
{/snippet}

{#snippet seeAll()}
	<Dialog>
		<Dialog.Trigger class="btn preset-tonal btn-sm">
			<Trophy class="size-4" aria-hidden="true" /> See all
		</Dialog.Trigger>
		<Portal>
			<Dialog.Backdrop class="fixed inset-0 z-50 bg-surface-50-950/60 backdrop-blur-xs" />
			<Dialog.Positioner
				class="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
			>
				<Dialog.Content
					class="flex max-h-[90dvh] w-full max-w-lg flex-col gap-4 overflow-y-auto card rounded-b-none preset-filled-surface-100-900 p-5 shadow-2xl sm:rounded-b-container"
				>
					<div class="flex items-start justify-between gap-3">
						<div class="flex flex-col gap-1">
							<Dialog.Title class="flex items-center gap-2 h4">
								<Trophy class="size-5 text-accent-icon" aria-hidden="true" /> Achievements
							</Dialog.Title>
							<Dialog.Description class="text-sm text-muted">
								{count} of {ACHIEVEMENTS.length} earned.
							</Dialog.Description>
						</div>
						<Dialog.CloseTrigger class="btn-close" aria-label="Close"
							><X class="size-4" /></Dialog.CloseTrigger
						>
					</div>
					<ul class="flex flex-col gap-4">
						{#each all as a (a.id)}
							{@render row(a, true)}
						{/each}
					</ul>
				</Dialog.Content>
			</Dialog.Positioner>
		</Portal>
	</Dialog>
{/snippet}

<section
	class="flex flex-col gap-3 card preset-filled-surface-100-900 p-4 sm:p-5"
	aria-labelledby="achievements-heading"
>
	<div class="flex flex-wrap items-center gap-2">
		<h2 id="achievements-heading" class="flex items-center gap-2 h5">
			<Trophy class="size-5 text-accent-icon" aria-hidden="true" /> Achievements
		</h2>
		<span class="ml-auto text-sm text-muted">{count} of {ACHIEVEMENTS.length}</span>
		{@render seeAll()}
	</div>
	{#if next.length}
		<ul class="flex flex-col gap-3" aria-label="Closest to unlocking">
			{#each next as a (a.id)}
				{@render row(a, false)}
			{/each}
		</ul>
	{:else}
		<p class="text-sm text-muted">Every achievement earned. Well played.</p>
	{/if}
</section>
