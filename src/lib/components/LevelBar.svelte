<script lang="ts">
	import { Progress } from '@skeletonlabs/skeleton-svelte';
	import { levelOf } from '$lib/xp';

	// The player's level from their total XP, with the bar to the next one ($lib/xp.ts).
	// compact: the level and a short bar on one line, for the player header.
	// title: the rank to show beside the level ($lib/ranks.ts), when there's room for it.
	let { xp, compact = false, title }: { xp: number; compact?: boolean; title?: string } = $props();

	const level = $derived(levelOf(xp));
</script>

{#if compact}
	<span class="flex items-center gap-2 text-xs font-semibold">
		Level {level.level}
		<Progress value={level.into} max={level.needed} class="w-20">
			<Progress.Label class="sr-only">
				{level.into} of {level.needed} XP to level {level.level + 1}
			</Progress.Label>
			<Progress.Track class="h-1.5">
				<Progress.Range class="bg-primary-500" />
			</Progress.Track>
		</Progress>
	</span>
{:else}
	<Progress value={level.into} max={level.needed} class="flex w-full flex-col gap-1.5">
		<Progress.Label class="flex items-baseline justify-between gap-2 text-sm">
			<span class="font-semibold"
				>Level {level.level}{#if title}<span class="font-normal text-muted">
						· {title}</span
					>{/if}</span
			>
			<span class="text-muted">{level.into} / {level.needed} XP to level {level.level + 1}</span>
		</Progress.Label>
		<Progress.Track class="h-2">
			<Progress.Range class="bg-primary-500 transition-[width] duration-500" />
		</Progress.Track>
	</Progress>
{/if}
