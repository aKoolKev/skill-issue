<script lang="ts">
	import { untrack } from 'svelte';
	import { goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Link } from '@lucide/svelte';
	import { SegmentedControl } from '@skeletonlabs/skeleton-svelte';
	import ClearableInput from '$lib/components/ClearableInput.svelte';
	import Spinner from '$lib/components/Spinner.svelte';
	import { sendJson } from '$lib/api';
	import { getProfile, PlayerNotFound } from '$lib/chesscom';
	import { getUser } from '$lib/lichess';
	import { parsePlayer, playerKey, SOURCES, USERNAME, type Source } from '$lib/source';

	// Links the signed-in user's chess account: pick the site, type the username, and it's checked
	// on that site before it's saved (/api/me). Then on to today's session for it.
	// current: the account linked now, if any, to start the form on.
	let { current = null }: { current?: string | null } = $props();

	// The starting value only: the page re-keys the form when the linked account changes
	const start = untrack(() => (current ? parsePlayer(current) : null));
	let source = $state<Source>(start?.source ?? 'chesscom');
	let username = $state(start?.username ?? '');
	let checking = $state(false);
	let problem = $state('');

	const valid = $derived(USERNAME.test(username.trim()));

	async function link(event: SubmitEvent) {
		event.preventDefault();
		if (!valid || checking) return;
		const name = username.trim();
		checking = true;
		problem = '';
		try {
			await (source === 'lichess' ? getUser(name) : getProfile(name));
			const key = playerKey(source, name).toLowerCase();
			await sendJson('/api/me', 'PUT', { chessUsername: key });
			await invalidate('app:me');
			await goto(resolve('/u/[username]/today', { username: key }));
		} catch (err) {
			problem =
				err instanceof PlayerNotFound
					? `No ${SOURCES[source].label} player called “${name}”. Check the spelling.`
					: `Couldn’t reach ${SOURCES[source].label}. Try again in a moment.`;
		} finally {
			checking = false;
		}
	}
</script>

<form class="flex w-full flex-col gap-3" onsubmit={link}>
	<SegmentedControl
		value={source}
		onValueChange={(d) => {
			source = d.value as Source;
			problem = '';
		}}
	>
		<SegmentedControl.Label class="label-text">Where do you play?</SegmentedControl.Label>
		<SegmentedControl.Control class="gap-1 self-start p-1">
			<SegmentedControl.Indicator class="preset-accent" />
			{#each Object.entries(SOURCES) as [value, { label }] (value)}
				<SegmentedControl.Item {value} class="btn-sm">
					<SegmentedControl.ItemText class="data-[state=checked]:text-on-accent">
						{label}
					</SegmentedControl.ItemText>
					<SegmentedControl.ItemHiddenInput />
				</SegmentedControl.Item>
			{/each}
		</SegmentedControl.Control>
	</SegmentedControl>

	<div class="label">
		<label class="label-text" for="chess-username">Your {SOURCES[source].label} username</label>
		<div class="field-group grid-cols-[1fr_auto]">
			<ClearableInput
				id="chess-username"
				type="text"
				placeholder={source === 'lichess' ? 'e.g. drnykterstein' : 'e.g. hikaru'}
				autocomplete="off"
				autocapitalize="off"
				spellcheck="false"
				clearLabel="Clear username"
				aria-invalid={problem ? 'true' : undefined}
				aria-describedby={problem ? 'link-problem' : undefined}
				autofocus
				bind:value={username}
			/>
			<button type="submit" class="btn-primary" disabled={!valid || checking}>
				{#if checking}<Spinner label="Checking" />{:else}<Link class="size-4" />{/if}
				Link
			</button>
		</div>
	</div>
	{#if problem}
		<p id="link-problem" class="text-sm text-danger" role="alert">{problem}</p>
	{/if}
</form>
