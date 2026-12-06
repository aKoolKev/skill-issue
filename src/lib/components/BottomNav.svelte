<script lang="ts">
	import { Navigation } from '@skeletonlabs/skeleton-svelte';
	import { page } from '$app/state';
	import { isActive, navLinks } from '$lib/nav';
	import UserAvatar from '$lib/components/UserAvatar.svelte';

	// Desktop-only tabs stay out, so phones keep 5 tabs at most
	let links = $derived(
		navLinks(Boolean(page.data.user), page.data.chessUsername).filter((l) => !l.desktopOnly)
	);
</script>

<!-- Phones only (md:hidden); TopNav covers wider screens. Fixed to the bottom
     of the screen, with room for the iPhone home indicator below it. -->
<Navigation
	layout="bar"
	class="fixed inset-x-0 bottom-0 z-40 border-t border-surface-200-800 px-2 py-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] md:hidden"
	data-covers="bottom"
>
	<Navigation.Menu class="grid auto-cols-fr grid-flow-col gap-2">
		{#each links as link (link.href)}
			{@const Icon = link.icon}
			<Navigation.TriggerAnchor
				href={link.href}
				aria-current={isActive(link.section ?? link.href, page.url.pathname) ? 'page' : undefined}
				class="group gap-0.5 py-1 aria-[current=page]:text-accent"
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
					<Icon class="size-5" />
				{/if}
				<Navigation.TriggerText>{link.label}</Navigation.TriggerText>
			</Navigation.TriggerAnchor>
		{/each}
	</Navigation.Menu>
</Navigation>
