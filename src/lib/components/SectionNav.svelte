<script lang="ts">
	import { activeSection } from '$lib/sectionSpy';

	// Links to the sections of a long settings page (Profile). `list`: the sticky column beside
	// the page on wide screens, highlighting the section in view. `chips`: a scrollable row of
	// the same links at the top, for phones. Each section needs the id given here and a
	// small scroll-margin (scroll-mt-6): the page's scroll-padding already clears the sticky header.
	type Section = { id: string; label: string };
	let {
		sections,
		variant,
		class: className = ''
	}: { sections: Section[]; variant: 'list' | 'chips'; class?: string } = $props();

	let active = $state('');
	// A tapped link stays lit until you scroll yourself: near the bottom the jump can't bring its
	// section up to the band, and the spy would light a later one instead
	let pinned = false;
	function pick(id: string) {
		active = id;
		pinned = true;
	}

	// Watch a band from just under the header to a little under halfway down: the first section
	// in it is the one you're reading (sectionSpy.ts picks it)
	$effect(() => {
		if (variant !== 'list' || typeof IntersectionObserver === 'undefined') return;
		const ids = sections.map((s) => s.id);
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a local value, not state
		const inBand = new Set<string>();
		// Only once scrolled: a page too short to scroll is always at its bottom
		const atBottom = () =>
			window.scrollY > 0 &&
			window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
		const update = () => {
			if (!pinned) active = activeSection(ids, inBand, active, atBottom());
		};
		const unpin = () => (pinned = false);
		const userScrolls = ['wheel', 'touchstart', 'keydown'] as const;

		const io = new IntersectionObserver(
			(entries) => {
				for (const { target, isIntersecting } of entries) {
					if (isIntersecting) inBand.add(target.id);
					else inBand.delete(target.id);
				}
				update();
			},
			{ rootMargin: '-96px 0px -55% 0px' }
		);
		for (const id of ids) {
			const el = document.getElementById(id);
			if (el) io.observe(el);
		}
		update();
		// The observer doesn't fire when the page bottoms out mid-section, so check on scroll too
		window.addEventListener('scroll', update, { passive: true });
		for (const type of userScrolls) window.addEventListener(type, unpin, { passive: true });
		return () => {
			io.disconnect();
			window.removeEventListener('scroll', update);
			for (const type of userScrolls) window.removeEventListener(type, unpin);
		};
	});
</script>

{#if variant === 'list'}
	<nav aria-label="Profile sections" class={className}>
		<ul class="flex flex-col gap-1">
			{#each sections as section (section.id)}
				<li>
					<a
						href="#{section.id}"
						aria-current={active === section.id ? 'location' : undefined}
						onclick={() => pick(section.id)}
						class="block rounded-base px-3 py-2 text-sm transition-colors {active === section.id
							? 'preset-tonal font-medium'
							: 'text-muted hover:preset-tonal hover:text-inherit'}"
					>
						{section.label}
					</a>
				</li>
			{/each}
		</ul>
	</nav>
{:else}
	<!-- Bleeds to the screen edges so the row can scroll under them -->
	<nav aria-label="Profile sections" class={className}>
		<ul
			class="-mx-4 flex scroll-px-4 scrollbar-none gap-2 overflow-x-auto overscroll-x-contain px-4 sm:-mx-6 sm:scroll-px-6 sm:px-6"
		>
			{#each sections as section (section.id)}
				<li class="shrink-0">
					<a href="#{section.id}" class="btn preset-tonal btn-sm">{section.label}</a>
				</li>
			{/each}
		</ul>
	</nav>
{/if}
