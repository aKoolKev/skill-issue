<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { SegmentedControl } from '@skeletonlabs/skeleton-svelte';
	import { CircleCheck, LibraryBig, Puzzle, Sparkles } from '@lucide/svelte';
	import ClearableInput from '$lib/components/ClearableInput.svelte';
	import OpeningGuide from '$lib/components/OpeningGuide.svelte';
	import { OPENINGS } from '$lib/data/openingGuide';
	import { CATEGORIES, CONCEPTS, type Category } from '$lib/data/library';
	import { library } from '$lib/library.svelte';
	import { onMount } from 'svelte';
	import PinControls from '$lib/components/PinControls.svelte';
	import { pins } from '$lib/pins.svelte';
	import { pinnedFirst } from '$lib/pins';

	onMount(() => void pins.open(Boolean(page.data.user)));

	// Two sections, picked at the top: Topics (chess ideas every player should know, grouped by
	// kind, with a quiz to drill them) and Openings & defences (OpeningGuide). ?section=openings
	const SECTIONS = [
		{ value: 'topics', label: 'Topics' },
		{ value: 'openings', label: 'Openings & defences' }
	] as const;
	const section = $derived(
		page.url.searchParams.get('section') === 'openings' ? 'openings' : 'topics'
	);
	const category = $derived.by(() => {
		const c = page.url.searchParams.get('category');
		return c && c in CATEGORIES ? (c as Category) : undefined;
	});
	let query = $state('');

	const shown = $derived(
		CONCEPTS.filter(
			(c) =>
				(!category || c.category === category) &&
				(!query.trim() ||
					`${c.name} ${c.summary}`.toLowerCase().includes(query.trim().toLowerCase()))
		)
	);
	// Your pinned topics first, in the order you arranged them
	const sorted = $derived(pinnedFirst(shown, pins.list('topics'), (c) => c.id));
	const learnedCount = $derived(CONCEPTS.filter((c) => library.learned(c.id)).length);

	function go(params: Record<string, string>) {
		const url =
			resolve('/library') + (Object.keys(params).length ? `?${new URLSearchParams(params)}` : '');
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above, plus a query
		goto(url, { replace: true, reset: false });
	}
	const pick = (next?: Category) => go(next ? { category: next } : {});
	function pickSection(next: string) {
		query = '';
		go(next === 'openings' ? { section: 'openings' } : {});
	}

	const quizHref = $derived(resolve('/library/quiz') + (category ? `?category=${category}` : ''));
	const categories = Object.entries(CATEGORIES) as [Category, (typeof CATEGORIES)[Category]][];
	// The unpinned topics under a heading per category, so the cards needn't each say theirs
	const groups = $derived(
		categories
			.map(([id, info]) => ({
				id,
				label: info.label,
				topics: sorted.rest.filter((c) => c.category === id)
			}))
			.filter((g) => g.topics.length)
	);
</script>

{#snippet topic(concept: (typeof CONCEPTS)[number])}
	<li
		class="relative flex h-full flex-col gap-1.5 card preset-filled-surface-100-900 p-3 transition-colors hover:preset-filled-surface-200-800 sm:gap-2 sm:p-4"
	>
		<div class="flex items-start justify-between gap-2">
			<h2 class="text-base font-semibold">
				<!-- The whole card is the link (its ::after covers the card); the pin buttons sit above it -->
				<a
					href={resolve('/library/[id]', { id: concept.id })}
					class="after:absolute after:inset-0 after:rounded-container">{concept.name}</a
				>
			</h2>
			<div class="flex shrink-0 items-center gap-1">
				{#if concept.puzzle}
					<Puzzle class="size-4 shrink-0 text-accent-icon" aria-label="Has a puzzle" />
				{/if}
				{#if library.learned(concept.id)}
					<CircleCheck class="size-5 shrink-0 text-tint-success" aria-label="Learned" />
				{/if}
				<PinControls scope="topics" id={concept.id} name={concept.name} />
			</div>
		</div>
		<p class="text-sm text-muted">{concept.summary}</p>
		{#if sorted.pinned.includes(concept)}
			<!-- Pinned topics sit outside their category's heading, so they still say it -->
			<span class="mt-auto chip self-start preset-tonal text-xs"
				>{CATEGORIES[concept.category].label}</span
			>
		{/if}
	</li>
{/snippet}

<svelte:head>
	<title>Library · Skill Issue</title>
</svelte:head>

<main class="page-enter mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8">
	<header class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
		<div class="flex flex-col gap-1">
			<h1 class="flex items-center gap-3 h2">
				<LibraryBig class="size-8 text-accent-icon" aria-hidden="true" /> Library
			</h1>
			<p class="text-muted">
				{#if section === 'topics'}
					{CONCEPTS.length} ideas every player should know.
					{learnedCount
						? `${learnedCount} learned so far.`
						: 'Get one right in Quiz me a few times and it counts as learned.'}
				{:else}
					{OPENINGS.length} openings and defences worth knowing first, and the idea behind each.
				{/if}
			</p>
		</div>
		{#if section === 'topics'}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved, plus a query -->
			<a href={quizHref} class="btn self-start preset-accent btn-lg sm:self-auto">
				<Sparkles class="size-5" /> Quiz me{category ? ` on ${CATEGORIES[category].label}` : ''}
			</a>
		{/if}
	</header>

	<SegmentedControl value={section} onValueChange={(d) => d.value && pickSection(d.value)}>
		<SegmentedControl.Label class="sr-only">Section</SegmentedControl.Label>
		<SegmentedControl.Control class="w-full gap-1 p-1 sm:w-auto sm:self-start">
			<SegmentedControl.Indicator class="preset-accent" />
			{#each SECTIONS as option (option.value)}
				<SegmentedControl.Item value={option.value} class="flex-1 sm:flex-none">
					<SegmentedControl.ItemText class="data-[state=checked]:text-on-accent">
						{option.label}
					</SegmentedControl.ItemText>
					<SegmentedControl.ItemHiddenInput />
				</SegmentedControl.Item>
			{/each}
		</SegmentedControl.Control>
	</SegmentedControl>

	{#if section === 'openings'}
		<ClearableInput
			class="max-w-sm"
			type="search"
			placeholder="Search, e.g. Sicilian"
			aria-label="Search the openings"
			clearLabel="Clear the search"
			bind:value={query}
		/>
		<OpeningGuide {query} />
	{:else}
		<div class="flex flex-col gap-3">
			<div class="flex flex-wrap gap-2" role="group" aria-label="Category">
				<button
					type="button"
					class="chip {!category ? 'preset-accent' : 'preset-tonal'}"
					aria-pressed={!category}
					onclick={() => pick()}>All</button
				>
				{#each categories as [id, info] (id)}
					<button
						type="button"
						class="chip {category === id ? 'preset-accent' : 'preset-tonal'}"
						aria-pressed={category === id}
						onclick={() => pick(id)}>{info.label}</button
					>
				{/each}
			</div>
			<ClearableInput
				class="max-w-sm"
				type="search"
				placeholder="Search, e.g. fork"
				aria-label="Search the topics"
				clearLabel="Clear the search"
				bind:value={query}
			/>
			{#if category}
				<p class="text-sm text-muted">{CATEGORIES[category].about}</p>
			{/if}
		</div>

		{#if shown.length}
			{#if sorted.pinned.length}
				<section class="flex flex-col gap-3" aria-labelledby="pinned-topics">
					<h2 id="pinned-topics" class="text-sm font-semibold text-muted">Pinned</h2>
					<ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
						{#each sorted.pinned as concept (concept.id)}{@render topic(concept)}{/each}
					</ul>
				</section>
			{/if}
			{#each groups as group (group.id)}
				<section class="flex flex-col gap-3" aria-labelledby="topics-{group.id}">
					<!-- One category picked: its name is already on the chip and the button -->
					<h2
						id="topics-{group.id}"
						class="flex items-baseline gap-2 h5 {category ? 'sr-only' : ''}"
					>
						{group.label} <span class="text-sm font-normal text-muted">{group.topics.length}</span>
					</h2>
					<ul class="grid gap-2 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3">
						{#each group.topics as concept (concept.id)}{@render topic(concept)}{/each}
					</ul>
				</section>
			{/each}
		{:else}
			<p class="card preset-filled-surface-100-900 p-5 text-muted">Nothing matches “{query}”.</p>
		{/if}
	{/if}
</main>
