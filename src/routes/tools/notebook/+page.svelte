<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { ArrowLeft, NotebookText, Plus, StickyNote } from '@lucide/svelte';
	import Board from '$lib/components/Board.svelte';
	import Spinner from '$lib/components/Spinner.svelte';
	import { notebook } from '$lib/notebook.svelte';
	import { newStudy, titleOf, type Study } from '$lib/notebook';

	// Your studies ($lib/notebook.ts): positions you laid out, the lines you played from them and
	// your notes on each step. Newest first.
	const signedIn = $derived(Boolean(page.data.user));

	onMount(() => {
		void notebook.open(signedIn);
	});

	function create() {
		const study = notebook.put(newStudy());
		void goto(resolve('/tools/notebook/[id]', { id: study.id }));
	}

	const notes = (s: Study) =>
		(s.startNote.trim() ? 1 : 0) + s.moves.filter((m) => m.note.trim()).length;
	const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
	const when = (time: number) =>
		new Date(time).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
</script>

<svelte:head>
	<title>Notebook · Skill Issue</title>
</svelte:head>

<main class="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-6 md:py-8">
	<a href={resolve('/tools')} class="btn self-start btn-sm hover:preset-tonal">
		<ArrowLeft class="size-4" /> Tools
	</a>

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
		<button type="button" class="btn preset-accent" onclick={create}>
			<Plus class="size-4" /> New study
		</button>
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
		<ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
			{#each notebook.studies as study (study.id)}
				<li>
					<a
						href={resolve('/tools/notebook/[id]', { id: study.id })}
						class="flex h-full gap-4 card preset-filled-surface-100-900 p-3 transition-colors hover:preset-filled-surface-200-800"
					>
						<div class="pointer-events-none w-24 shrink-0" aria-hidden="true">
							<Board
								fen={study.start}
								orientation={study.orientation}
								coordinates={false}
								class="overflow-hidden rounded-base"
							/>
						</div>
						<div class="flex min-w-0 flex-col gap-1 py-1">
							<h2 class="truncate font-sans text-base font-semibold">{titleOf(study)}</h2>
							<p class="text-sm text-muted">
								{plural(study.moves.length, 'move')} · {plural(notes(study), 'note')}
							</p>
							<p class="mt-auto text-xs text-muted">Edited {when(study.updated)}</p>
						</div>
					</a>
				</li>
			{/each}
		</ul>
	{/if}

	{#if notebook.ready && !signedIn}
		<p class="text-sm text-muted">
			Saved in this browser. <a href={resolve('/login')} class="anchor">Sign in</a> to keep your notebook
			on every device.
		</p>
	{/if}
</main>
