<script lang="ts">
	import { resolve } from '$app/paths';
	import { History, Swords } from '@lucide/svelte';
	import { weekScore, type RematchResult } from '$lib/rematch';

	// Today's way into Rematch Past You, with this week's score
	let { username, results, games }: { username: string; results: RematchResult[]; games: number } =
		$props();
	const score = $derived(weekScore(results));
</script>

<section
	class="flex flex-col gap-3 card preset-filled-surface-100-900 p-4 sm:p-5"
	aria-labelledby="rematch-heading"
>
	<div class="flex flex-wrap items-baseline justify-between gap-2">
		<h2 id="rematch-heading" class="flex items-center gap-2 h5">
			<History class="size-5 text-accent-icon" aria-hidden="true" /> Rematch Past You
		</h2>
		<span class="text-sm text-muted tabular-nums">You {score.you} – Past You {score.past}</span>
	</div>
	<p class="text-sm text-muted">
		Replay one of {games} lost {games === 1 ? 'game' : 'games'} from just before your blunder, and try
		to do better than you did.
	</p>
	<a href={resolve('/u/[username]/rematch', { username })} class="btn self-start preset-tonal">
		<Swords class="size-4" aria-hidden="true" /> Pick a game
	</a>
</section>
