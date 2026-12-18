<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { NotebookText, Plus, StickyNote } from '@lucide/svelte';
	import Board from '$lib/components/Board.svelte';
	import Spinner from '$lib/components/Spinner.svelte';
	import PinControls from '$lib/components/PinControls.svelte';
	import { pins } from '$lib/pins.svelte';
	import { pinnedFirst } from '$lib/pins';
	import { notebook } from '$lib/notebook.svelte';
	import { newStudy, titleOf, type Study } from '$lib/notebook';
	import { countMoves, countNotes } from '$lib/noteTree';

	// Your studies ($lib/notebook.ts): positions you laid out, the lines you played from them and
	// your notes on each step. Newest first.
	const signedIn = $derived(Boolean(page.data.user));

	onMount(() => {
		void notebook.open(signedIn);
		void pins.open(signedIn);
	});

	function create() {
		const study = notebook.put(newStudy());
		void goto(resolve('/notebook/[id]', { id: study.id }));
	}

	// Your pinned studies first, in the order you arranged them
	const sorted = $derived(pinnedFirst(notebook.studies, pins.list('studies'), (s) => s.id));
	const notes = (s: Study) => (s.startNote.trim() ? 1 : 0) + countNotes(s.moves);
	const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
	const when = (time: number) =>
		new Date(time).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
</script>

{#snippet row(study: Study)}
	<li
		class="relative flex h-full gap-4 card preset-filled-surface-100-900 p-3 transition-colors hover:preset-filled-surface-200-800"
	>
		<div class="pointer-events-none w-24 shrink-0" aria-hidden="true">
			<Board
				fen={study.start}
				orientation={study.orientation}
				coordinates={false}
				class="overflow-hidden rounded-base"
			/>
		</div>
		<div class="flex min-w-0 flex-1 flex-col gap-1 py-1">
			<div class="flex items-start justify-between gap-1">
				<h2 class="truncate font-sans text-base font-semibold">
					<!-- The whole card is the link (its ::after covers the card); the pin buttons sit above it -->
					<a
						href={resolve('/notebook/[id]', { id: study.id })}
						class="after:absolute after:inset-0 after:rounded-container">{titleOf(study)}</a
					>
				</h2>
				<PinControls scope="studies" id={study.id} name={titleOf(study)} class="-mt-1" />
			</div>
			<p class="text-sm text-muted">
				{plural(countMoves(study.moves), 'move')} · {plural(notes(study), 'note')}
			</p>
			<p class="mt-auto text-xs text-muted">Edited {when(study.updated)}</p>
		</div>
	</li>
{/snippet}

<svelte:head>
	<title>Notebook · Skill Issue</title>
</svelte:head>

<main class="page-enter mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8">
	<header class="flex flex-wrap items-end justify-between gap-4">
		<div class="flex flex-col gap-1">
			<h1 class="flex items-center gap-3 h2">
				<NotebookText class="size-8 text-accent-icon" aria-hidden="true" /> Notebook
			</h1>
			<p class="text-muted">
				Set up any position, play a line from it and write down why. Then play it through or get
				quizzed on it.
			</p>
		</div>
		<!-- The empty state has its own button: one is enough -->
		{#if notebook.studies.length}
			<button type="button" class="btn preset-accent" onclick={create}>
				<Plus class="size-4" /> New study
			</button>
		{/if}
	</header>

	{#if !notebook.ready}
		<p class="flex items-center gap-2 text-muted"><Spinner class="size-4" /> Opening…</p>
	{:else if !notebook.studies.length}
		<div
			class="flex flex-col items-center gap-3 card preset-filled-surface-100-900 px-6 py-12 text-center"
		>
			<span class="flex size-14 items-center justify-center rounded-full preset-tonal">
				<StickyNote class="size-7 text-accent-icon" aria-hidden="true" />
			</span>
			<h2 class="h4">No studies yet</h2>
			<p class="max-w-md text-muted">
				Start with a position that keeps going wrong for you: an opening you mix up, an ending you
				can’t convert. Write the idea in your own words.
			</p>
			<button type="button" class="btn preset-accent" onclick={create}>
				<Plus class="size-4" /> New study
			</button>
		</div>
	{:else}
		{#if sorted.pinned.length}
			<section class="flex flex-col gap-3" aria-labelledby="pinned-studies">
				<h2 id="pinned-studies" class="text-sm font-semibold text-muted">Pinned</h2>
				<ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
					{#each sorted.pinned as study (study.id)}{@render row(study)}{/each}
				</ul>
			</section>
			{#if sorted.rest.length}<h2 class="text-sm font-semibold text-muted">All studies</h2>{/if}
		{/if}
		<ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
			{#each sorted.rest as study (study.id)}{@render row(study)}{/each}
		</ul>
	{/if}

	{#if notebook.ready && !signedIn}
		<p class="text-sm text-muted">
			Saved in this browser. <a href={resolve('/login')} class="anchor">Sign in</a> to keep your notebook
			on every device.
		</p>
	{/if}
</main>
