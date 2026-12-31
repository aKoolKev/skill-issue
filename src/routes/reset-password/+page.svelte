<script>
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { KeyRound, Mail } from '@lucide/svelte';
	import { pageTitle } from '$lib/title';
	import { toaster } from '$lib/toaster';
	import ClearableInput from '$lib/components/ClearableInput.svelte';
	import Spinner from '$lib/components/Spinner.svelte';

	let { data, form } = $props(); // form: { email, sent, message? }

	// Starts as the signed-in email, or what was sent when the page reloads without JavaScript
	let email = $state(untrack(() => form?.email ?? data.email));
	let code = $state('');
	let password = $state('');
	let sent = $state(untrack(() => form?.sent ?? false)); // on step 2, entering the code
	let busy = $state(''); // the action that's running: 'send' | 'reset'

	// Keep ?redirectTo= on the actions, so it ends where the person was headed
	const query = $derived.by(() => {
		const redirectTo = page.url.searchParams.get('redirectTo');
		return redirectTo ? `redirectTo=${encodeURIComponent(redirectTo)}&` : '';
	});

	/** @type {import('$app/forms').SubmitFunction} */
	const submitSend = () => {
		const again = sent;
		busy = 'send';
		return async ({ result, update }) => {
			await update({ reset: false });
			if (result.type === 'success') {
				sent = true;
				code = '';
				if (again) toaster.success({ title: 'New code sent' });
			}
			busy = '';
		};
	};

	/** @type {import('$app/forms').SubmitFunction} */
	const submitReset = () => {
		busy = 'reset';
		return async ({ result, update }) => {
			if (result.type === 'redirect') toaster.success({ title: 'Password changed' });
			await update({ reset: false });
			busy = '';
		};
	};
</script>

<svelte:head>
	<title>{pageTitle('Reset password')}</title>
</svelte:head>

<main class="page-enter mx-auto flex max-w-sm flex-col gap-4 p-6">
	<h1 class="h3">Reset password</h1>

	{#if !sent}
		<form method="POST" action="?{query}/send" use:enhance={submitSend} class="flex flex-col gap-3">
			<div class="label">
				<label class="label-text" for="reset-email">Email</label>
				<ClearableInput
					credentials
					id="reset-email"
					name="email"
					type="email"
					autocomplete="email"
					required
					aria-describedby="reset-email-hint"
					clearLabel="Clear email"
					bind:value={email}
				/>
				<p id="reset-email-hint" class="text-sm text-muted">
					We’ll email you a code to set a new password.
				</p>
			</div>
			{@render problem()}
			<button class="btn-primary max-sm:min-h-11" disabled={busy !== ''}>
				{#if busy === 'send'}<Spinner label="" delay={0} /> Sending code…{:else}<Mail
						class="size-4"
					/> Email me a code{/if}
			</button>
		</form>
	{:else}
		<p class="text-sm text-muted" role="status">
			If <strong class="break-words">{email}</strong> has an account, a code is on its way from Neon Auth.
			It works for 5 minutes. Check spam if you don’t see it.
		</p>
		<form
			method="POST"
			action="?{query}/reset"
			use:enhance={submitReset}
			class="flex flex-col gap-3"
		>
			<!-- autocomplete=username: password managers save the new password under this email -->
			<input type="hidden" name="email" value={email} autocomplete="username" />
			<div class="label">
				<label class="label-text" for="reset-code">Code</label>
				<ClearableInput
					credentials
					id="reset-code"
					name="code"
					inputmode="numeric"
					autocomplete="one-time-code"
					required
					clearLabel="Clear code"
					bind:value={code}
				/>
			</div>
			<div class="label">
				<label class="label-text" for="reset-new-password">New password</label>
				<ClearableInput
					credentials
					id="reset-new-password"
					name="password"
					type="password"
					autocomplete="new-password"
					minlength={8}
					required
					aria-describedby="reset-password-hint"
					clearLabel="Clear new password"
					bind:value={password}
				/>
				<p id="reset-password-hint" class="text-sm text-muted">At least 8 characters.</p>
			</div>
			{@render problem()}
			<button class="btn-primary max-sm:min-h-11" disabled={busy !== ''}>
				{#if busy === 'reset'}<Spinner label="" delay={0} /> Saving…{:else}<KeyRound
						class="size-4"
					/> Save new password{/if}
			</button>
		</form>

		<div class="flex flex-wrap justify-center gap-2">
			<form method="POST" action="?{query}/send" use:enhance={submitSend}>
				<input type="hidden" name="email" value={email} />
				<button class="btn-ghost btn-sm max-sm:min-h-11" disabled={busy !== ''}>
					{#if busy === 'send'}<Spinner label="" delay={0} />{/if}
					Send a new code
				</button>
			</form>
			<button type="button" class="btn-ghost btn-sm max-sm:min-h-11" onclick={() => (sent = false)}>
				Change email
			</button>
		</div>
	{/if}

	{#if !data.email}
		<a class="btn-ghost btn-sm max-sm:min-h-11" href={resolve('/login')}>Back to sign in</a>
	{/if}
</main>

{#snippet problem()}
	{#if form?.message && form.sent === sent}
		<p class="text-sm text-danger" role="alert">{form.message}</p>
	{/if}
{/snippet}
