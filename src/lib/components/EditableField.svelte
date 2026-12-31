<script lang="ts">
	import { tick, untrack } from 'svelte';
	import type { Component } from 'svelte';
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '$app/forms';
	import { refreshAll } from '$app/navigation';
	import { Pencil } from '@lucide/svelte';
	import ClearableInput from '$lib/components/ClearableInput.svelte';
	import Spinner from '$lib/components/Spinner.svelte';
	import Tip from '$lib/components/Tip.svelte';
	import { toaster } from '$lib/toaster';

	// One account detail on the Profile page (name, username) as a compact row: the value and a
	// pencil. The pencil swaps the row for its form, so the page opens with no field to type in
	// (and nothing grabs focus). The form posts to its own action; a failed save stays open with
	// the server's message, a saved one closes and reloads the page data.
	let {
		id,
		icon: Icon,
		label,
		value,
		empty = 'Not set',
		prefix = '',
		action,
		name,
		error = null,
		hint,
		saveLabel = 'Save',
		savedTitle,
		normalize = (text: string) => text.trim(),
		open = $bindable(false),
		inputProps = {}
	}: {
		id: string;
		icon: Component;
		label: string;
		/** The saved value */
		value: string;
		/** Shown instead of an empty value */
		empty?: string;
		/** Shown before the value, e.g. "@" */
		prefix?: string;
		action: string;
		/** The form field's name, as the action reads it */
		name: string;
		error?: string | null;
		hint?: string;
		saveLabel?: string;
		savedTitle: string;
		/** How a typed value compares with the saved one (Save stays off until it differs) */
		normalize?: (text: string) => string;
		open?: boolean;
		/** A few extra attributes for the input */
		inputProps?: {
			maxlength?: number;
			placeholder?: string;
			autocapitalize?: 'none' | 'off' | 'sentences' | 'words' | 'characters';
			spellcheck?: boolean;
		};
	} = $props();

	// Starts as the saved value (untrack: only the starting value), and again on each Edit
	let draft = $state(untrack(() => value));
	let saving = $state(false);
	// The server's message only counts for a save tried since this Edit opened
	let tried = $state(false);
	let input = $state<HTMLInputElement>();
	let editButton = $state<HTMLButtonElement>();
	const changed = $derived(draft.trim() !== '' && normalize(draft) !== value);

	// Opened by the pencil: start from the saved value and put the cursor in the field
	async function edit() {
		draft = value;
		tried = false;
		open = true;
		await tick();
		input?.focus();
	}
	async function cancel() {
		open = false;
		await tick();
		editButton?.focus();
	}

	const submit: SubmitFunction = () => {
		saving = true;
		tried = true;
		return async ({ result, update }) => {
			// reset: false keeps what was typed if the save fails
			await update({ reset: false });
			if (result.type === 'success') {
				// Reload the value everywhere it shows (the header, the greeting)
				await refreshAll();
				toaster.success({ title: savedTitle });
				open = false;
			}
			saving = false;
		};
	};
</script>

<div {id} class="scroll-mt-24">
	{#if open}
		<form method="POST" {action} use:enhance={submit} class="flex flex-col gap-2">
			<label class="flex items-center gap-3 text-sm font-medium" for="{id}-input">
				<Icon class="size-4 shrink-0 text-muted" aria-hidden="true" />
				{label}
			</label>
			<ClearableInput
				id="{id}-input"
				{name}
				clearLabel="Clear {label.toLowerCase()}"
				aria-describedby={hint ? `${id}-hint` : undefined}
				bind:value={draft}
				bind:ref={input}
				onkeydown={(event) => {
					if (event.key === 'Escape') cancel();
				}}
				{...inputProps}
			/>
			{#if hint}
				<p id="{id}-hint" class="text-sm text-muted">{hint}</p>
			{/if}
			{#if error && tried}
				<p class="text-sm text-danger" role="alert">{error}</p>
			{/if}
			<!-- Cancel first, the action last (on the right), like the dialogs -->
			<div class="flex justify-end gap-2">
				<button type="button" class="btn-outline btn-sm" onclick={cancel}>Cancel</button>
				<button class="btn-primary btn-sm" disabled={!changed || saving}>
					{#if saving}<Spinner label="Saving" />{/if}
					{saveLabel}
				</button>
			</div>
		</form>
	{:else}
		<div class="flex items-center gap-3">
			<Icon class="size-4 shrink-0 text-muted" aria-hidden="true" />
			<!-- Phones: the label over the value. Wider: side by side, the labels lined up. -->
			<div class="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-baseline sm:gap-4">
				<span class="text-sm text-muted sm:w-24 sm:shrink-0">{label}</span>
				{#if value}
					<span class="truncate font-medium">{prefix}{value}</span>
				{:else}
					<span class="text-muted italic">{empty}</span>
				{/if}
			</div>
			<Tip text="Edit {label.toLowerCase()}">
				<button
					type="button"
					class="tap-target btn-icon btn-icon-sm hover:preset-tonal"
					aria-label="Edit {label.toLowerCase()}"
					bind:this={editButton}
					onclick={edit}
				>
					<Pencil class="size-4" />
				</button>
			</Tip>
		</div>
	{/if}
</div>
