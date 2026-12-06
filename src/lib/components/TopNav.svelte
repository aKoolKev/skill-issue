<script lang="ts">
	import { page } from '$app/state';
	import { isActive, navLinks } from '$lib/nav';
	import type { Snippet } from 'svelte';
	import UserAvatar from '$lib/components/UserAvatar.svelte';
	import Tip from '$lib/components/Tip.svelte';
	import { MediaQuery } from 'svelte/reactivity';

	// children: the theme picker, drawn just before the last tab (Profile, or Sign in)
	let { children }: { children?: Snippet } = $props();

	let links = $derived(navLinks(Boolean(page.data.user), page.data.chessUsername));

	// Tabs show icons only until xl: with their words, they crowded the app name
	// off the row on tablets and small laptops. Icon-only, each gets a hover tip.
	const labelled = new MediaQuery('min-width: 80rem');
</script>

<!-- The tabs show on wider screens only (hidden md:inline-flex); BottomNav covers phones.
     Icons only below xl (the words would crowd the app name).
     The theme picker (children) shows on every screen, right before Profile / Sign in. -->
<nav aria-label="Main" class="flex shrink-0 items-center gap-1 xl:gap-2">
	{#each links as link, i (link.href)}
		{@const Icon = link.icon}
		{#if i === links.length - 1}{@render children?.()}{/if}
		{#snippet tab()}
			<a
				href={link.href}
				aria-current={isActive(link.section ?? link.href, page.url.pathname) ? 'page' : undefined}
				aria-label={link.label}
				class="group btn-ghost hidden btn-sm aria-[current=page]:text-accent md:inline-flex"
			>
				{#if link.avatar && page.data.avatarUrl}
					<!-- Your picture in place of the icon; an accent ring marks it as the current page -->
					<UserAvatar
						name={page.data.user?.name ?? ''}
						src={page.data.avatarUrl}
						decorative
						class="size-5 text-xs group-aria-[current=page]:ring-2 group-aria-[current=page]:ring-accent"
					/>
				{:else}
					<Icon class="size-4" />
				{/if}
				<span class="hidden xl:inline">{link.label}</span>
			</a>
		{/snippet}
		{#if labelled.current}
			{@render tab()}
		{:else}
			<Tip text={link.label} class="hidden md:inline-flex">{@render tab()}</Tip>
		{/if}
	{/each}
</nav>
