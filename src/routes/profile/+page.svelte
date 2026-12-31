<script>
	import { onMount } from 'svelte';
	import { SegmentedControl, Switch } from '@skeletonlabs/skeleton-svelte';
	import BoardStylePicker from '$lib/components/BoardStylePicker.svelte';
	import { preferences, setPreference, TEXT_SIZES } from '$lib/preferences.svelte';
	import { setSound, sound } from '$lib/sound.svelte';
	import { load } from '$lib/storage';
	import { levelOf } from '$lib/xp';
	import { rankOf } from '$lib/ranks';
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import {
		Accessibility,
		AtSign,
		CalendarDays,
		KeyRound,
		LogOut,
		Mail,
		Palette,
		ShieldCheck,
		SlidersHorizontal,
		Swords,
		TriangleAlert,
		UserRound
	} from '@lucide/svelte';
	import { parsePlayer, SOURCES } from '$lib/source';
	import LinkForm from '$lib/components/LinkForm.svelte';
	import UserAvatar from '$lib/components/UserAvatar.svelte';
	import EditableField from '$lib/components/EditableField.svelte';
	import SectionNav from '$lib/components/SectionNav.svelte';
	import { pageTitle } from '$lib/title';
	import Spinner from '$lib/components/Spinner.svelte';
	import ClearableInput from '$lib/components/ClearableInput.svelte';

	// Only signed-in users get here: hooks.server.js sends everyone else to /login.
	let { data, form } = $props();

	const user = $derived(data.user);
	// The linked chess account, "name" or "name@lichess"
	const chess = $derived(data.chessUsername ? parsePlayer(data.chessUsername) : null);
	let changingChess = $state(false);
	// Board style: unlocked by your level. The account's XP, or this browser's if it's ahead (a
	// save still on its way)
	let localXp = $state(0);
	onMount(async () => {
		if (data.chessUsername) localXp = (await load(`xp:${data.chessUsername}`)) ?? 0;
	});
	const level = $derived(levelOf(Math.max(data.xp ?? 0, localXp)).level);

	const TEXT_LABELS = { normal: 'Normal', large: 'Large', larger: 'Larger' };
	/** @type {{ key: 'reduceMotion' | 'underlineLinks' | 'coordinates', label: string, hint: string }[]} */
	const accessToggles = [
		{
			key: 'reduceMotion',
			label: 'Reduce motion',
			hint: 'No animations, sliding pieces or confetti, even if your device doesn’t ask for it.'
		},
		{
			key: 'underlineLinks',
			label: 'Underline links',
			hint: 'So links stand out without relying on color.'
		},
		{
			key: 'coordinates',
			label: 'Board coordinates',
			hint: 'The a–h and 1–8 along the edges of every board.'
		}
	];

	// The list beside the page (SectionNav). A new section goes here and gets the same id below.
	const sections = [
		{ id: 'chess', label: 'Chess account' },
		{ id: 'account', label: 'Account' },
		{ id: 'board-style', label: 'Board style' },
		{ id: 'preferences', label: 'Preferences' },
		{ id: 'accessibility', label: 'Accessibility' },
		{ id: 'delete-account', label: 'Delete account' }
	];

	// Username: how others find you. A link to /profile#username opens its form (without focusing it).
	let usernameOpen = $state(false);
	$effect(() => {
		if (page.url.hash === '#username') usernameOpen = true;
	});
	/** How the server will save a typed username: lowercase, without a leading at sign */
	const asUsername = (/** @type {string} */ text) => text.trim().replace(/^@/, '').toLowerCase();

	const memberSince = $derived(
		data.memberSince
			? new Date(data.memberSince).toLocaleDateString(undefined, {
					month: 'long',
					day: 'numeric',
					year: 'numeric'
				})
			: ''
	);

	// Delete account: a second step that asks for the password and DELETE typed out
	let confirmingDelete = $state(false);
	let deleting = $state(false);
	let deletePassword = $state('');
	let deleteConfirm = $state('');
	const canDelete = $derived(deleteConfirm.trim() === 'DELETE' && deletePassword !== '');

	/** @type {import('$app/forms').SubmitFunction} */
	const submitDelete = () => {
		deleting = true;
		return async ({ update }) => {
			// On success the action redirects home, signed out; on failure show why
			await update({ reset: false });
			deleting = false;
		};
	};
</script>

<svelte:head>
	<title>{pageTitle('Profile')}</title>
</svelte:head>

<!-- Wide screens: the section list in a sticky column on the left, the settings beside it -->
<div
	class="page-enter mx-auto max-w-2xl px-4 py-6 sm:p-6 lg:grid lg:max-w-5xl lg:grid-cols-[12rem_minmax(0,42rem)] lg:justify-center lg:gap-10"
>
	<SectionNav {sections} variant="list" class="sticky top-24 hidden self-start lg:block" />
	<main class="flex min-w-0 flex-col gap-6">
		<!-- Who you are. Sign out shares the name's row, so the email and date below get the
	     full width. -->
		<header class="flex items-center gap-4">
			<!-- Your initial (the "Profile pictures" recipe swaps in an upload here) -->
			<UserAvatar name={user?.name || user?.email || '?'} class="size-16 text-2xl" decorative />
			<div class="flex min-w-0 flex-1 flex-col gap-1">
				<div class="flex items-start justify-between gap-3">
					<h1 class="min-w-0 h3 break-words">{user?.name || 'Your profile'}</h1>
					<form method="POST" action="/login?/signOut" class="shrink-0">
						<!-- Phones: just the icon, so the name keeps the row -->
						<button class="btn-outline btn-sm" aria-label="Sign out" title="Sign out"
							><LogOut class="size-4" /> <span class="hidden sm:inline">Sign out</span></button
						>
					</form>
				</div>
				<p class="flex items-center gap-1.5 text-sm text-muted">
					<Mail class="size-4 shrink-0" />
					<span class="min-w-0 break-all">{user?.email}</span>
				</p>
				{#if memberSince}
					<p class="flex items-center gap-1.5 text-sm text-muted">
						<CalendarDays class="size-4 shrink-0" />
						Member since {memberSince}
					</p>
				{/if}
				{#if data.isAdmin}
					<a href={resolve('/admin')} class="flex items-center gap-1.5 anchor text-sm">
						<ShieldCheck class="size-4 shrink-0" aria-hidden="true" /> Admin dashboard
					</a>
				{/if}
			</div>
		</header>
		<!-- Phones: the same sections as a row of links, to jump down the page -->
		<SectionNav {sections} variant="chips" class="lg:hidden" />

		<!-- The chess account the app reviews: Change opens the link form right here -->
		<section
			id="chess"
			aria-labelledby="chess-heading"
			class="reveal-in flex scroll-mt-6 flex-col gap-3"
		>
			<h2 id="chess-heading" class="flex items-center gap-2 h6">
				<Swords class="size-4 text-accent-icon" aria-hidden="true" /> Chess account
			</h2>
			<div class="flex flex-wrap items-center gap-3 card preset-filled-surface-100-900 p-4">
				<p class="min-w-0 flex-1">
					{#if chess}
						<span class="font-semibold break-all">{chess.username}</span>
						<span class="text-muted">on {SOURCES[chess.source].label}</span>
					{:else}
						<span class="text-muted">None linked yet</span>
					{/if}
				</p>
				{#if !changingChess}
					<button
						type="button"
						class="btn-secondary btn-sm"
						aria-expanded="false"
						onclick={() => (changingChess = true)}>{chess ? 'Change' : 'Link'}</button
					>
				{/if}
				{#if changingChess}
					<div class="flex w-full flex-col gap-3 border-t border-surface-200-800 pt-3">
						<LinkForm current={data.chessUsername} />
						<button
							type="button"
							class="btn-ghost self-start btn-sm"
							onclick={() => (changingChess = false)}>Cancel</button
						>
						{#if chess}
							<p class="text-sm text-muted">
								Progress on {chess.username} stays saved, and comes back if you link it again.
							</p>
						{/if}
					</div>
				{/if}
			</div>
		</section>

		<!-- Name and username: a compact row each; a pencil opens its form in place -->
		<section
			id="account"
			aria-labelledby="account-heading"
			class="reveal-in flex scroll-mt-6 flex-col gap-3"
		>
			<h2 id="account-heading" class="flex items-center gap-2 h6">
				<UserRound class="size-4 text-accent-icon" aria-hidden="true" /> Account
			</h2>
			<div
				class="flex flex-col divide-y divide-surface-200-800 card preset-filled-surface-100-900 px-4 [&>*]:py-3"
			>
				<EditableField
					id="name"
					icon={UserRound}
					label="Name"
					value={user?.name ?? ''}
					action="?/updateName"
					name="name"
					error={form && 'message' in form ? form.message : null}
					saveLabel="Save name"
					savedTitle="Name saved"
					inputProps={{ maxlength: 50 }}
				/>
				<!-- Its own form, so saving one field never resends the other -->
				<EditableField
					id="username"
					icon={AtSign}
					label="Username"
					value={data.username}
					prefix="@"
					action="?/updateUsername"
					name="username"
					error={form && 'usernameMessage' in form ? form.usernameMessage : null}
					hint="How others find you. Lowercase letters, numbers, - or _."
					saveLabel={data.username ? 'Save username' : 'Set username'}
					savedTitle="Username saved"
					normalize={asUsername}
					bind:open={usernameOpen}
					inputProps={{
						placeholder: 'your-name',
						autocapitalize: 'none',
						spellcheck: false,
						maxlength: 31
					}}
				/>
				<!-- Reset with an emailed code, then back here -->
				<div class="flex items-center gap-3">
					<KeyRound class="size-4 shrink-0 text-muted" aria-hidden="true" />
					<span class="flex-1 text-sm text-muted">Password</span>
					<a
						class="btn-outline btn-sm max-sm:min-h-11"
						href="{resolve('/reset-password')}?redirectTo=/profile"
					>
						Reset password
					</a>
				</div>
			</div>
		</section>

		<!-- On/off with a label and a hint: the template's "Device preferences" recipe -->
		{#snippet prefSwitch(
			/** @type {string} */ label,
			/** @type {string} */ hint,
			/** @type {boolean} */ checked,
			/** @type {(on: boolean) => void} */ onChange
		)}
			<Switch
				class="flex w-full items-start justify-between gap-4"
				{checked}
				onCheckedChange={(details) => onChange(details.checked)}
			>
				<Switch.Label class="flex flex-col">
					<span class="font-medium">{label}</span>
					<span class="text-sm text-muted">{hint}</span>
				</Switch.Label>
				<Switch.Control class="mt-1 shrink-0">
					<Switch.Thumb />
				</Switch.Control>
				<Switch.HiddenInput />
			</Switch>
		{/snippet}

		<!-- Board style: every board color and piece set you've unlocked, and what's still to come -->
		<section
			id="board-style"
			aria-labelledby="style-heading"
			class="reveal-in flex scroll-mt-6 flex-col gap-3"
		>
			<div class="flex flex-col gap-1">
				<h2 id="style-heading" class="flex items-center gap-2 h6">
					<Palette class="size-4 text-accent-icon" />
					Board style
				</h2>
				<p class="text-sm text-muted">
					Level {level}, {rankOf(level).title}. Levelling up unlocks more. Used on every board on
					this device.
				</p>
			</div>
			<div class="card preset-filled-surface-100-900 p-4">
				<BoardStylePicker {level} />
			</div>
		</section>

		<!-- Preferences and accessibility, saved on this device ($lib/preferences.svelte.ts) -->
		<section
			id="preferences"
			aria-labelledby="prefs-heading"
			class="reveal-in flex scroll-mt-6 flex-col gap-3"
		>
			<div class="flex flex-col gap-1">
				<h2 id="prefs-heading" class="flex items-center gap-2 h6">
					<SlidersHorizontal class="size-4 text-accent-icon" />
					Preferences
				</h2>
				<p class="text-sm text-muted">Saved on this device.</p>
			</div>
			<div
				class="flex flex-col divide-y divide-surface-200-800 card preset-filled-surface-100-900 px-4 [&>*]:py-4"
			>
				<div class="flex flex-col gap-4">
					{@render prefSwitch(
						'Sounds',
						'Little notes for right answers, wins and level ups.',
						sound.on,
						setSound
					)}
					{@render prefSwitch(
						'Haptics',
						'A tick on taps and a buzz for right and wrong answers, on phones that support it.',
						preferences.haptics,
						(on) => setPreference('haptics', on)
					)}
				</div>
			</div>
		</section>

		<section
			id="accessibility"
			aria-labelledby="access-heading"
			class="reveal-in flex scroll-mt-6 flex-col gap-3"
		>
			<div class="flex flex-col gap-1">
				<h2 id="access-heading" class="flex items-center gap-2 h6">
					<Accessibility class="size-4 text-accent-icon" />
					Accessibility
				</h2>
				<p class="text-sm text-muted">Saved on this device.</p>
			</div>
			<div
				class="flex flex-col divide-y divide-surface-200-800 card preset-filled-surface-100-900 px-4 [&>*]:py-4"
			>
				<div class="flex flex-col gap-2">
					<span class="font-medium" id="text-size-label">Text size</span>
					<SegmentedControl
						value={preferences.textSize}
						onValueChange={(details) =>
							setPreference(
								'textSize',
								/** @type {import('$lib/preferences.svelte').TextSize} */ (details.value)
							)}
						aria-labelledby="text-size-label"
					>
						<SegmentedControl.Control class="w-full gap-1 p-1">
							<SegmentedControl.Indicator class="preset-accent" />
							{#each TEXT_SIZES as size (size)}
								<SegmentedControl.Item value={size} class="btn-sm">
									<SegmentedControl.ItemText class="data-[state=checked]:text-on-accent">
										{TEXT_LABELS[size]}
									</SegmentedControl.ItemText>
									<SegmentedControl.ItemHiddenInput />
								</SegmentedControl.Item>
							{/each}
						</SegmentedControl.Control>
					</SegmentedControl>
				</div>
				<div class="flex flex-col gap-4">
					{#each accessToggles as toggle (toggle.key)}
						{@render prefSwitch(toggle.label, toggle.hint, preferences[toggle.key], (on) =>
							setPreference(toggle.key, on)
						)}
					{/each}
				</div>
			</div>
		</section>

		<!-- Delete account: two steps, the second asks for the password and DELETE typed out -->
		<section
			id="delete-account"
			aria-labelledby="danger-heading"
			class="reveal-in flex scroll-mt-6 flex-col gap-3 card border border-error-500/40 p-4"
		>
			<div class="flex flex-col gap-1">
				<h2 id="danger-heading" class="flex items-center gap-2 h6 text-danger">
					<TriangleAlert class="size-4" />
					Delete account
				</h2>
				<p class="text-sm text-muted">Permanently deletes your account and everything in it.</p>
			</div>
			{#if !confirmingDelete}
				<button
					type="button"
					class="btn-outline btn self-start text-danger"
					onclick={() => (confirmingDelete = true)}
				>
					Delete my account
				</button>
			{:else}
				<form
					method="POST"
					action="?/deleteAccount"
					use:enhance={submitDelete}
					class="flex flex-col gap-3"
				>
					<div class="label">
						<label class="label-text" for="delete-password">Password</label>
						<ClearableInput
							id="delete-password"
							name="password"
							type="password"
							required
							clearLabel="Clear password"
							bind:value={deletePassword}
						/>
					</div>
					<div class="label">
						<label class="label-text" for="delete-confirm">Type DELETE to confirm</label>
						<ClearableInput
							id="delete-confirm"
							name="confirm"
							autocomplete="off"
							autocapitalize="characters"
							required
							clearLabel="Clear confirmation"
							bind:value={deleteConfirm}
						/>
					</div>
					{#if form?.deleteMessage}
						<p class="text-sm text-danger" role="alert">{form.deleteMessage}</p>
					{/if}
					<!-- Cancel first, the action last (on the right), like every other dialog -->
					<div class="flex flex-wrap gap-2">
						<button
							type="button"
							class="btn-outline btn"
							onclick={() => {
								confirmingDelete = false;
								deletePassword = '';
								deleteConfirm = '';
							}}
						>
							Cancel
						</button>
						<button class="btn preset-danger" disabled={!canDelete || deleting}>
							{#if deleting}<Spinner label="Deleting" />{/if}
							Delete account forever
						</button>
					</div>
				</form>
			{/if}
		</section>

		<footer class="flex flex-wrap justify-center gap-x-2 text-sm text-muted">
			<a class="p-3 anchor" href={resolve('/terms')}>Terms of Service</a>
			<a class="p-3 anchor" href={resolve('/privacy')}>Privacy Policy</a>
		</footer>
	</main>
</div>
