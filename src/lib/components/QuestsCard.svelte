<script lang="ts">
	import { Progress } from '@skeletonlabs/skeleton-svelte';
	import {
		BookOpen,
		CalendarCheck,
		CircleCheck,
		Flame,
		ScrollText,
		Skull,
		Swords,
		Target
	} from '@lucide/svelte';
	import {
		CLEAR_XP,
		isDone,
		QUEST_XP,
		questLabel,
		type QuestDay,
		type QuestKind
	} from '$lib/quests';

	// Today's three quests ($lib/quests.ts) with their progress, on the Today page.
	let { day }: { day: QuestDay } = $props();

	const ICONS: Record<QuestKind, typeof Target> = {
		right: Target,
		boss: Skull,
		streak: Flame,
		line: BookOpen,
		fight: Swords,
		session: CalendarCheck
	};
	const done = $derived(day.quests.filter(isDone).length);
</script>

<section
	class="flex flex-col gap-3 card preset-filled-surface-100-900 p-4 sm:p-5"
	aria-labelledby="quests-heading"
>
	<div class="flex flex-wrap items-baseline justify-between gap-2">
		<h2 id="quests-heading" class="flex items-center gap-2 h5">
			<ScrollText class="size-5 text-accent-icon" aria-hidden="true" /> Daily quests
		</h2>
		<span class="text-sm text-muted">
			{day.cleared ? 'All done today' : `${done} of ${day.quests.length} done`}
		</span>
	</div>
	<ul class="flex flex-col gap-3">
		{#each day.quests as quest, i (i)}
			{@const Icon = ICONS[quest.kind]}
			{@const complete = isDone(quest)}
			<li class="flex items-center gap-3">
				<span
					class="flex size-9 shrink-0 items-center justify-center rounded-full {complete
						? 'preset-accent'
						: 'preset-tonal'}"
				>
					{#if complete}
						<CircleCheck class="size-5" aria-hidden="true" />
					{:else}
						<Icon class="size-4.5" aria-hidden="true" />
					{/if}
				</span>
				<Progress
					value={quest.progress}
					max={quest.target}
					class="flex min-w-0 flex-1 flex-col gap-1"
				>
					<div class="flex items-baseline justify-between gap-2 text-sm">
						<Progress.Label class={complete ? 'text-muted line-through' : 'font-medium'}>
							{questLabel(quest)}
						</Progress.Label>
						<span class="shrink-0 text-xs text-muted tabular-nums">
							{complete ? `+${QUEST_XP} XP` : `${quest.progress}/${quest.target}`}
						</span>
					</div>
					<Progress.Track class="h-1.5">
						<Progress.Range class="bg-primary-500 transition-[width] duration-500" />
					</Progress.Track>
				</Progress>
			</li>
		{/each}
	</ul>
	<p class="text-xs text-muted">
		+{QUEST_XP} XP each, and +{CLEAR_XP} more for all three. New quests every day.
	</p>
</section>
