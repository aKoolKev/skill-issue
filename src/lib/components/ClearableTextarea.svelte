<script lang="ts">
	import { XIcon } from '@lucide/svelte';
	import type { HTMLTextareaAttributes } from 'svelte/elements';

	// ClearableInput for multi-line text: a Skeleton-styled textarea with a ✕ in its top-right
	// corner that clears it (shown only while there's text). It grows with its text up to a
	// limit, then scrolls. Every other attribute goes to the <textarea>. Same labelling rule
	// as ClearableInput: don't wrap it in a <label>; use <label for={id}> instead.
	let {
		value = $bindable(''),
		ref = $bindable(),
		clearLabel,
		onclear,
		class: className = '',
		credentials = false,
		...rest
	}: Omit<HTMLTextareaAttributes, 'value'> & {
		value?: string;
		/** The <textarea> element, e.g. to focus it */
		ref?: HTMLTextAreaElement;
		/** Screen reader name for the ✕, e.g. "Clear note" */
		clearLabel: string;
		/** Runs after clearing, instead of putting the cursor back in the box */
		onclear?: () => void;
		/** Classes for the wrapper */
		class?: string;
		/** A sign-in or sign-up field: let the browser and password managers fill it */
		credentials?: boolean;
	} = $props();

	// No autofill, except where you sign in or sign up (`credentials`). Browsers honor
	// autocomplete="off"; password managers each have their own "ignore this field" attribute
	// (1Password, LastPass, Bitwarden, Dashlane), so a task name or search box never gets an
	// email or password filled in.
	const noAutofill = {
		autocomplete: 'off',
		'data-1p-ignore': '',
		'data-lpignore': 'true',
		'data-bwignore': 'true',
		'data-form-type': 'other'
	} as const;

	function clear() {
		value = '';
		if (onclear) onclear();
		else ref?.focus();
	}
</script>

<div class="relative {className}">
	<!-- input: Skeleton's field style works on textareas too. leading-normal: its default line
	     height is tight for several lines. field-sizing-content: grows with the text, between
	     the min and max height (older browsers just keep the min). pr-11: text stops short of the ✕ -->
	<textarea
		class="input field-sizing-content max-h-48 min-h-20 pr-11 leading-normal"
		bind:value
		bind:this={ref}
		{...rest}
		{...credentials ? {} : noAutofill}></textarea>
	{#if value}
		<!-- type="button": inside a form it would otherwise submit -->
		<button
			type="button"
			class="absolute top-1 right-1 btn-icon size-8 hover:preset-tonal"
			aria-label={clearLabel}
			onclick={clear}
		>
			<XIcon class="size-4" />
		</button>
	{/if}
</div>
