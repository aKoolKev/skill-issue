<script>
	import { pageTitle } from '$lib/title';
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { LogIn, UserRoundPlus } from '@lucide/svelte';
	import Spinner from '$lib/components/Spinner.svelte';
	import ClearableInput from '$lib/components/ClearableInput.svelte';

	let { form } = $props(); // what the action returned: { email, message } on error
	// 'signin' | 'signup'. ?mode=signup opens on Create account (the invite page's button).
	let mode = $state(page.url.searchParams.get('mode') === 'signup' ? 'signup' : 'signin');
	let loading = $state(false);
	const isSignUp = $derived(mode === 'signup');

	// Field values, bound so each field's ✕ can clear it
	let name = $state('');
	let username = $state('');
	let email = $state('');
	let password = $state('');
	// A failed sign-in or sign-up sends the fields back: keep them filled in
	$effect(() => {
		if (form?.email) email = form.email;
		if (form && 'username' in form) {
			name = form.name ?? '';
			username = form.username ?? '';
		}
	});

	// Keep ?redirectTo= (set by hooks.server.js) on the action, so signing in
	// lands back on the protected page that sent them here.
	const action = $derived.by(() => {
		const redirectTo = page.url.searchParams.get('redirectTo');
		const keep = redirectTo ? `redirectTo=${encodeURIComponent(redirectTo)}&` : '';
		return `?${keep}/${isSignUp ? 'signUp' : 'signIn'}`;
	});

	// use:enhance submits without a full page reload; this drives the button's spinner and text
	/** @type {import('@sveltejs/kit').SubmitFunction} */
	const submit = () => {
		loading = true;
		return async ({ update }) => {
			await update();
			loading = false;
		};
	};
</script>

<svelte:head>
	<title>{pageTitle(isSignUp ? 'Create account' : 'Sign in')}</title>
</svelte:head>

<main class="page-enter mx-auto flex max-w-sm flex-col gap-4 p-6">
	<h1 class="h3">{isSignUp ? 'Create account' : 'Welcome back'}</h1>

	<form method="POST" {action} use:enhance={submit} class="flex flex-col gap-3">
		<!-- Not wrapping <label>s: each field's ✕ button would end up in its name -->
		{#if isSignUp}
			<div class="label">
				<label class="label-text" for="login-name">Name</label>
				<ClearableInput
					credentials
					id="login-name"
					name="name"
					autocomplete="name"
					maxlength={50}
					clearLabel="Clear name"
					bind:value={name}
				/>
			</div>
		{/if}

		{#if isSignUp}
			<div class="label">
				<label class="label-text" for="login-username">Username</label>
				<ClearableInput
					credentials
					id="login-username"
					name="username"
					autocomplete="username"
					autocapitalize="none"
					spellcheck="false"
					minlength={3}
					maxlength={31}
					required
					aria-describedby="login-username-hint"
					clearLabel="Clear username"
					bind:value={username}
				/>
				<p id="login-username-hint" class="text-sm text-muted">
					How others find you. Lowercase letters, numbers, - or _.
				</p>
			</div>
		{/if}

		<div class="label">
			<label class="label-text" for="login-email">Email</label>
			<ClearableInput
				credentials
				id="login-email"
				name="email"
				type="email"
				autocomplete="email"
				required
				clearLabel="Clear email"
				bind:value={email}
			/>
		</div>

		<div class="label">
			<label class="label-text" for="login-password">Password</label>
			<ClearableInput
				credentials
				id="login-password"
				name="password"
				type="password"
				autocomplete={isSignUp ? 'new-password' : 'current-password'}
				minlength={isSignUp ? 8 : undefined}
				required
				aria-describedby={isSignUp ? 'login-password-hint' : undefined}
				clearLabel="Clear password"
				bind:value={password}
			/>
			{#if isSignUp}
				<p id="login-password-hint" class="text-sm text-muted">At least 8 characters.</p>
			{/if}
		</div>

		{#if form?.message}
			<p class="text-sm text-danger" role="alert">{form.message}</p>
		{/if}

		{#if isSignUp}
			<p class="text-sm text-muted">
				By signing up you agree to the <a class="anchor" href={resolve('/terms')}>Terms</a> and
				<a class="anchor" href={resolve('/privacy')}>Privacy Policy</a>.
			</p>
		{/if}

		<button class="btn-primary" disabled={loading}>
			<!-- delay 0: the text changes straight away, so the spinner should too -->
			{#if loading}<Spinner label="" delay={0} />
				{isSignUp ? 'Creating account…' : 'Signing in…'}{:else if isSignUp}<UserRoundPlus
					class="size-4"
				/> Create account{:else}<LogIn class="size-4" /> Sign in{/if}
		</button>
	</form>

	<button
		type="button"
		class="btn-ghost btn-sm"
		onclick={() => (mode = isSignUp ? 'signin' : 'signup')}
	>
		{isSignUp ? 'Have an account? Sign in' : 'No account? Sign up'}
	</button>
</main>
