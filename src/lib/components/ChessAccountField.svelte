<script lang="ts">
	import type { Snippet } from 'svelte';
	import { SegmentedControl } from '@skeletonlabs/skeleton-svelte';
	import ClearableInput from '$lib/components/ClearableInput.svelte';
	import { SOURCES, type Source } from '$lib/source';

	// Which site you play on and your username there: the sign-up form's optional chess account
	// and the link form (LinkForm.svelte). Form names (sourceName, usernameName) let a plain form post them;
	// children go beside the input (the link page's button).
	let {
		source = $bindable('chesscom'),
		username = $bindable(''),
		id = 'chess-username',
		label,
		hint,
		problem = '',
		sourceName,
		usernameName,
		autofocus = false,
		children
	}: {
		source?: Source;
		username?: string;
		id?: string;
		label?: string;
		/** Text under the input; replaced by `problem` when there is one */
		hint?: string;
		problem?: string;
		sourceName?: string;
		usernameName?: string;
		autofocus?: boolean;
		children?: Snippet;
	} = $props();

	const note = $derived(problem || hint);
</script>

<div class="flex flex-col gap-3">
	<SegmentedControl
		value={source}
		name={sourceName}
		onValueChange={(d) => (source = d.value as Source)}
	>
		<SegmentedControl.Label class="label-text">Where do you play?</SegmentedControl.Label>
		<SegmentedControl.Control class="gap-1 self-start p-1">
			<SegmentedControl.Indicator class="preset-accent" />
			{#each Object.entries(SOURCES) as [value, site] (value)}
				<SegmentedControl.Item {value} class="btn-sm">
					<SegmentedControl.ItemText class="data-[state=checked]:text-on-accent">
						{site.label}
					</SegmentedControl.ItemText>
					<SegmentedControl.ItemHiddenInput />
				</SegmentedControl.Item>
			{/each}
		</SegmentedControl.Control>
	</SegmentedControl>

	<div class="label">
		<label class="label-text" for={id}>{label ?? `Your ${SOURCES[source].label} username`}</label>
		<div class="field-group {children ? 'grid-cols-[1fr_auto]' : ''}">
			<ClearableInput
				{id}
				name={usernameName}
				type="text"
				placeholder={source === 'lichess' ? 'e.g. drnykterstein' : 'e.g. hikaru'}
				autocomplete="off"
				autocapitalize="off"
				spellcheck="false"
				clearLabel="Clear chess username"
				aria-invalid={problem ? 'true' : undefined}
				aria-describedby={note ? `${id}-note` : undefined}
				{autofocus}
				bind:value={username}
			/>
			{@render children?.()}
		</div>
		{#if note}
			<p
				id="{id}-note"
				class="text-sm {problem ? 'text-danger' : 'text-muted'}"
				role={problem ? 'alert' : undefined}
			>
				{note}
			</p>
		{/if}
	</div>
</div>
