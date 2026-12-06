<script lang="ts">
	import { untrack } from 'svelte';
	import { goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Link } from '@lucide/svelte';
	import ChessAccountField from '$lib/components/ChessAccountField.svelte';
	import Spinner from '$lib/components/Spinner.svelte';
	import { sendJson } from '$lib/api';
	import { accountProblem } from '$lib/chessAccount';
	import { parsePlayer, playerKey, USERNAME, type Source } from '$lib/source';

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
		problem = (await accountProblem(source, name)) ?? '';
		if (!problem) {
			const key = playerKey(source, name).toLowerCase();
			await sendJson('/api/me', 'PUT', { chessUsername: key });
			await invalidate('app:me');
			await goto(resolve('/u/[username]/today', { username: key }));
		}
		checking = false;
	}
</script>

<form class="flex w-full flex-col gap-3" onsubmit={link}>
	<ChessAccountField bind:source bind:username {problem} autofocus>
		<button type="submit" class="btn-primary" disabled={!valid || checking}>
			{#if checking}<Spinner label="Checking" />{:else}<Link class="size-4" />{/if}
			Link
		</button>
	</ChessAccountField>
</form>
