<script lang="ts">
	import { ExternalLink, GraduationCap, Play } from '@lucide/svelte';
	import { authorUrl, embedUrl, studyUrl, type StudyLink } from '$lib/studies';

	// A lesson from Lichess Practice, credited to its author. The embed is Lichess's own and only
	// loads when asked for, so nothing is fetched from Lichess until then.
	let { link, heading = 'Practice it on Lichess' }: { link: StudyLink; heading?: string } =
		$props();

	let open = $state(false);
	const dark = () => document.documentElement.dataset.mode === 'dark';
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- links to Lichess, not this app -->
<section class="flex flex-col gap-3" aria-label="Lesson from Lichess Practice">
	<div class="flex flex-col gap-1">
		<h2 class="flex items-center gap-2 h4">
			<GraduationCap class="size-5 text-accent-icon" aria-hidden="true" />
			{heading}
		</h2>
		<p class="text-sm text-muted">
			<a class="anchor" href={studyUrl(link)} target="_blank" rel="noreferrer">{link.study.name}</a
			>, a Lichess Practice lesson by
			<a class="anchor" href={authorUrl(link.study)} target="_blank" rel="noreferrer"
				>{link.study.author}</a
			>.
		</p>
	</div>
	{#if open}
		<iframe
			src={embedUrl(link, dark())}
			title="{link.study.name} by {link.study.author}, on Lichess"
			class="aspect-[3/4] w-full max-w-2xl rounded-base border border-surface-200-800 sm:aspect-[8/5]"
			loading="lazy"
			allowfullscreen
			referrerpolicy="no-referrer"
			sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
		></iframe>
		<a
			class="flex items-center gap-1.5 self-start anchor text-sm"
			href={studyUrl(link)}
			target="_blank"
			rel="noreferrer"
		>
			<ExternalLink class="size-4" aria-hidden="true" /> Open on Lichess
		</a>
	{:else}
		<button type="button" class="btn self-start preset-tonal" onclick={() => (open = true)}>
			<Play class="size-4" aria-hidden="true" /> Load the lesson
		</button>
		<p class="text-xs text-muted">Loads from lichess.org.</p>
	{/if}
</section>
<!-- eslint-enable svelte/no-navigation-without-resolve -->
