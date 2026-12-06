<script lang="ts">
	import { Avatar } from '@skeletonlabs/skeleton-svelte';

	// Someone's profile picture (ported from Hear Me Out), or the first letter of their name when
	// they have none, like the team page always showed. Skeleton's Avatar.
	let {
		name,
		src = null,
		decorative = false,
		active = false,
		class: className = 'size-6 text-xs'
	}: {
		name: string;
		src?: string | null;
		/** True when the name is written right beside it, so screen readers don't hear it twice */
		decorative?: boolean;
		/** Using the app right now (a teammate): a small dot on the corner */
		active?: boolean;
		class?: string;
	} = $props();

	const initial = $derived((name.trim() || '?').charAt(0).toUpperCase());
</script>

<!-- Keyed on src: Skeleton remembers a loaded image even after it's removed, so without a fresh
     Avatar, removing the picture would leave a blank circle. No loading="lazy": Skeleton hides
     the image until it loads, and browsers never fetch a hidden lazy image. The files are a few
     KB and cached forever, so loading them right away costs little. -->
<!-- relative + inline-flex: a box the "active now" dot can sit on the corner of -->
<span class="relative inline-flex shrink-0">
	{#key src}
		<Avatar
			class="shrink-0 preset-accent-soft font-bold {className}"
			aria-hidden={decorative ? 'true' : undefined}
		>
			{#if src}
				<Avatar.Image {src} alt={decorative ? '' : name} decoding="async" />
			{/if}
			<Avatar.Fallback aria-label={decorative ? undefined : name}>{initial}</Avatar.Fallback>
		</Avatar>
	{/key}
	{#if active}
		<!-- ring in the surface color: a gap between the dot and the picture -->
		<span
			class="absolute -right-0.5 -bottom-0.5 size-[28%] min-h-2 min-w-2 rounded-full bg-success-500 ring-2 ring-surface-50-950"
			title="Active now"
		></span>
		<span class="sr-only">(active now)</span>
	{/if}
</span>
