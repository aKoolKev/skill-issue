<script lang="ts">
	import { Eye, EyeOff, Mic, XIcon } from '@lucide/svelte';
	import { onMount, tick } from 'svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';
	import { listen, speechErrorText, speechSupported } from '$lib/speech';

	// A Skeleton text input with a ✕ that clears it (shown only while there's text).
	// A password field (type="password") also gets an eye that shows what was typed.
	// Every other attribute (id, type, name, placeholder, required...) goes to the <input>.
	// Don't wrap it in a <label>: the ✕ button's name would end up in the input's label.
	// Use <label for={id}> next to it instead.
	let {
		value = $bindable(''),
		ref = $bindable(),
		clearLabel,
		class: className = '',
		inputClass = '',
		credentials = false,
		voice,
		...rest
	}: Omit<HTMLInputAttributes, 'value'> & {
		value?: string;
		/** The <input> element, e.g. to focus it */
		ref?: HTMLInputElement;
		/** Screen reader name for the ✕, e.g. "Clear task name" */
		clearLabel: string;
		/** Classes for the wrapper, e.g. to size it inside a flex row */
		class?: string;
		/** Extra classes for the <input> itself, e.g. a smaller size */
		inputClass?: string;
		/** A sign-in or sign-up field: let the browser and password managers fill it */
		credentials?: boolean;
		/** Add a mic that types what you say, e.g. "Say the task name". Hidden where the
		 * browser can't do speech (Firefox). */
		voice?: string;
	} = $props();

	// Checked after mount: the server can't know, and the first render must match it
	let canSpeak = $state(false);
	onMount(() => {
		canSpeak = !!voice && speechSupported();
		return () => stopListening?.(); // stop the mic when the field goes away
	});
	let stopListening = $state<(() => void) | null>(null);
	let voiceError = $state('');

	// Tap to talk, tap again to stop. Words go after whatever is already typed, live as they're
	// heard; it stops by itself after a pause.
	function toggleVoice() {
		if (stopListening) return stopListening();
		voiceError = '';
		const before = value.trim();
		stopListening = listen({
			onText: (text) => (value = before && text ? `${before} ${text}` : before || text),
			onError: (code) => (voiceError = speechErrorText(code) ?? ''),
			onEnd: () => {
				stopListening = null;
				ref?.focus();
			}
		});
	}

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

	// The eye. Set through the spread below: Svelte doesn't allow a changing `type` next to
	// bind:value. No auto-capitals or spellcheck, which phones and browsers turn on for text.
	const isPassword = $derived(rest.type === 'password');
	let shown = $state(false);
	const passwordAttributes = $derived(
		isPassword
			? ({
					type: shown ? 'text' : 'password',
					autocapitalize: 'none',
					autocorrect: 'off',
					spellcheck: false
				} as const)
			: {}
	);
	// Changing the type sends the cursor to the start, so put it back where it was
	async function toggleShown() {
		const [start, end] = [ref?.selectionStart ?? null, ref?.selectionEnd ?? null];
		shown = !shown;
		await tick();
		// the next frame: the browser is still rebuilding the field right after the change
		requestAnimationFrame(() => ref?.setSelectionRange(start, end));
	}
	// Hidden again on submit, so the browser saves it as a password, not as text to suggest later
	$effect(() => {
		const form = isPassword ? ref?.form : null;
		if (!form) return;
		const hide = () => (shown = false);
		form.addEventListener('submit', hide);
		return () => form.removeEventListener('submit', hide);
	});

	// A second button at the right edge: the mic or the eye. The ✕ moves left to make room.
	const hasSecond = $derived(canSpeak || isPassword);

	// Clear, then put the cursor back so typing can start again straight away. The ✕ also
	// stops mousedown, so the input never loses focus: on iPhone that keeps the keyboard up,
	// and a row that closes when its input loses focus (a checklist step) stays open.
	function clear() {
		value = '';
		ref?.focus();
	}
</script>

<div class="relative {className}">
	<!-- pr-11: typed text stops short of the ✕ (pr-20: and the mic or eye) -->
	<input
		class="input {hasSecond ? 'pr-20' : 'pr-11'} {inputClass}"
		bind:value
		bind:this={ref}
		{...rest}
		{...credentials ? {} : noAutofill}
		{...passwordAttributes}
	/>
	{#if value}
		<!-- type="button": inside a form it would otherwise submit -->
		<button
			type="button"
			class="absolute inset-y-0 {hasSecond
				? 'right-10'
				: 'right-1'} my-auto btn-icon size-8 hover:preset-tonal"
			aria-label={clearLabel}
			onmousedown={(event) => event.preventDefault()}
			onclick={clear}
		>
			<XIcon class="size-4" />
		</button>
	{/if}
	{#if isPassword}
		<!-- mousedown is stopped like the ✕'s, so the field keeps focus and the keyboard stays up -->
		<button
			type="button"
			class="absolute inset-y-0 right-1 my-auto btn-icon size-8 hover:preset-tonal"
			aria-label={shown ? 'Hide password' : 'Show password'}
			onmousedown={(event) => event.preventDefault()}
			onclick={toggleShown}
		>
			{#if shown}<EyeOff class="size-4" />{:else}<Eye class="size-4" />{/if}
		</button>
	{:else if canSpeak}
		<!-- Pulses while listening. mousedown is stopped like the ✕'s, so the field keeps focus -->
		<button
			type="button"
			class="absolute inset-y-0 right-1 my-auto btn-icon size-8 {stopListening
				? 'preset-accent motion-safe:animate-pulse'
				: 'hover:preset-tonal'}"
			aria-label={stopListening ? 'Stop listening' : voice}
			aria-pressed={!!stopListening}
			onmousedown={(event) => event.preventDefault()}
			onclick={toggleVoice}
		>
			<Mic class="size-4" />
		</button>
	{/if}
</div>
{#if voiceError}
	<p class="pt-1 text-sm text-danger" role="alert">{voiceError}</p>
{/if}
