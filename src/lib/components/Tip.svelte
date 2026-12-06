<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { Portal, Tooltip } from '@skeletonlabs/skeleton-svelte';

	// A short hint on hover, for mouse and trackpad users: what a control or feature does, in a
	// few words. Zag's tooltip ignores touch, so phones never see it. Wraps its child in a span, so
	// it works around any element, including a Menu or Popover trigger. Once one tip has shown,
	// the next opens without the delay while the pointer moves along a toolbar.
	let {
		text,
		placement = 'bottom',
		class: className = '',
		children
	}: {
		text: string;
		placement?: 'top' | 'bottom' | 'left' | 'right';
		class?: string;
		children: Snippet;
	} = $props();

	// The trigger's props are typed for a button; here they go on the wrapping span
	const asSpan = (attributes: object) => attributes as HTMLAttributes<HTMLSpanElement>;
</script>

<Tooltip openDelay={500} closeDelay={0} positioning={{ placement, gutter: 6 }}>
	<Tooltip.Trigger>
		{#snippet element(attributes)}
			<span {...asSpan(attributes)} class="inline-flex {className}">{@render children()}</span>
		{/snippet}
	</Tooltip.Trigger>
	<Portal>
		<!-- z-50!: Zag sets the positioner's z-index inline (see ThemePicker) -->
		<Tooltip.Positioner class="pointer-events-none z-50!">
			<Tooltip.Content
				class="max-w-64 rounded-base preset-filled-surface-950-50 px-2 py-1 text-xs shadow-lg"
			>
				{text}
			</Tooltip.Content>
		</Tooltip.Positioner>
	</Portal>
</Tooltip>
