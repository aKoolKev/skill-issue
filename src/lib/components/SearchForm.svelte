<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Pin, PinOff, Search, X } from '@lucide/svelte';
	import { onMount } from 'svelte';
	import ClearableInput from '$lib/components/ClearableInput.svelte';
	import { SegmentedControl } from '@skeletonlabs/skeleton-svelte';
	import { readLocal, writeLocal } from '$lib/storage';
	import { parsePlayer, playerKey, SOURCES, USERNAME, type Source } from '$lib/source';

	// Look up a chess.com or Lichess username. Remembers the last few searches on this device (as
	// player keys, "name@lichess" for Lichess), and keeps pinned names (like your own) at the front
	// so they never drop off.
	let { autofocus = false }: { autofocus?: boolean } = $props();

	let username = $state('');
	let source = $state<Source>('chesscom');
	// Read after mount: the home page renders on the server, which can't see this device's list
	let recent = $state<string[]>([]);
	let pinned = $state<string[]>([]);
	onMount(() => {
		recent = readLocal<string[]>('recent', []);
		pinned = readLocal<string[]>('pinned', []);
		source = readLocal<Source>('source', 'chesscom') === 'lichess' ? 'lichess' : 'chesscom';
	});

	function pickSource(value: Source) {
		source = value;
		writeLocal('source', value);
	}

	const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
	const isPinned = (name: string) => pinned.some((p) => same(p, name));
	/** Recent searches that aren't already pinned */
	const unpinned = $derived(recent.filter((name) => !isPinned(name)));

	const valid = $derived(USERNAME.test(username.trim()));

	function open(name: string) {
		const clean = name.trim();
		if (!isPinned(clean)) {
			recent = [clean, ...recent.filter((r) => !same(r, clean))].slice(0, 5);
			writeLocal('recent', recent);
		}
		goto(resolve('/u/[username]', { username: clean }));
	}

	function remove(name: string) {
		recent = recent.filter((r) => !same(r, name));
		writeLocal('recent', recent);
	}

	function pin(name: string) {
		pinned = [...pinned, name];
		writeLocal('pinned', pinned);
		remove(name);
	}

	function unpin(name: string) {
		pinned = pinned.filter((p) => !same(p, name));
		writeLocal('pinned', pinned);
		recent = [name, ...recent].slice(0, 5);
		writeLocal('recent', recent);
	}
</script>

<form
	class="flex w-full flex-col gap-2"
	onsubmit={(event) => {
		event.preventDefault();
		if (valid) open(playerKey(source, username));
	}}
>
	<div class="flex flex-wrap items-center justify-between gap-2">
		<label class="label w-auto" for="username">
			<span class="label-text">{SOURCES[source].label} username</span>
		</label>
		<SegmentedControl value={source} onValueChange={(d) => pickSource(d.value as Source)}>
			<SegmentedControl.Label class="sr-only">Site</SegmentedControl.Label>
			<SegmentedControl.Control class="gap-1 p-1">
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
	</div>
	<div class="field-group grid-cols-[1fr_auto]">
		<ClearableInput
			id="username"
			type="text"
			placeholder={source === 'lichess' ? 'e.g. drnykterstein' : 'e.g. hikaru'}
			autocomplete="off"
			autocapitalize="off"
			spellcheck="false"
			clearLabel="Clear username"
			{autofocus}
			bind:value={username}
		/>
		<button type="submit" class="btn-primary" disabled={!valid}>
			<Search class="size-4" /> Go
		</button>
	</div>

	{#snippet chip(name: string, isPin: boolean)}
		{@const player = parsePlayer(name)}
		<span class="chip gap-0 p-0 {isPin ? 'preset-accent' : 'preset-tonal'}">
			<button type="button" class="py-1 pr-1 pl-3" onclick={() => open(name)}>
				{player.username}
				{#if player.source === 'lichess'}<span class="opacity-70">· Lichess</span>{/if}
			</button>
			<button
				type="button"
				class="p-1 opacity-60 hover:opacity-100 {isPin ? 'pr-2' : ''}"
				aria-label={isPin ? `Unpin ${name}` : `Pin ${name}`}
				title={isPin ? 'Unpin' : 'Pin'}
				onclick={() => (isPin ? unpin(name) : pin(name))}
			>
				{#if isPin}<PinOff class="size-3.5" />{:else}<Pin class="size-3.5" />{/if}
			</button>
			{#if !isPin}
				<button
					type="button"
					class="py-1 pr-2 pl-1 opacity-60 hover:opacity-100"
					aria-label="Remove {name} from recent searches"
					title="Remove"
					onclick={() => remove(name)}
				>
					<X class="size-3.5" />
				</button>
			{/if}
		</span>
	{/snippet}

	{#if pinned.length}
		<div class="flex flex-wrap items-center gap-2 text-sm">
			<span class="text-muted">Pinned:</span>
			{#each pinned as name (name)}
				{@render chip(name, true)}
			{/each}
		</div>
	{/if}

	{#if unpinned.length}
		<div class="flex flex-wrap items-center gap-2 text-sm">
			<span class="text-muted">Recent:</span>
			{#each unpinned as name (name)}
				{@render chip(name, false)}
			{/each}
		</div>
	{/if}
</form>
