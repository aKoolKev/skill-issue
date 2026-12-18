<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import PinControls from '$lib/components/PinControls.svelte';
	import { pins } from '$lib/pins.svelte';
	import { pinnedFirst } from '$lib/pins';
	import { TOOLS, type ToolPath } from '$lib/tools';
	import {
		ArrowRight,
		Bird,
		BookOpenCheck,
		Brain,
		Crown,
		Crosshair,
		NotebookPen,
		NotebookText,
		ScanEye,
		ShieldAlert,
		TimerReset,
		Wrench
	} from '@lucide/svelte';

	// Small tools around the board, open to everyone: no account or linked games needed ($lib/tools.ts)
	const ICONS: Record<ToolPath, typeof Wrench> = {
		'/notebook': NotebookText,
		'/tools/threats': ShieldAlert,
		'/tools/woodpecker': Bird,
		'/tools/calculate': Brain,
		'/tools/guess': ScanEye,
		'/tools/endgames': Crown,
		'/tools/openings': BookOpenCheck,
		'/tools/vision': Crosshair,
		'/tools/board': NotebookPen,
		'/tools/clock': TimerReset
	};
	const tools = TOOLS.map((tool) => ({
		...tool,
		href: resolve(tool.path),
		icon: ICONS[tool.path]
	}));

	onMount(() => void pins.open(Boolean(page.data.user)));
	// Your pinned tools first, in the order you arranged them
	const sorted = $derived(pinnedFirst(tools, pins.list('tools'), (t) => t.title));
</script>

{#snippet card(tool: (typeof tools)[number])}
	<li
		class="group relative flex h-full flex-col gap-3 card preset-filled-surface-100-900 p-5 transition-colors hover:preset-filled-surface-200-800"
	>
		<div class="flex items-start justify-between gap-2">
			<span class="flex size-11 items-center justify-center rounded-full preset-tonal">
				<tool.icon class="size-5 text-accent-icon" aria-hidden="true" />
			</span>
			<PinControls scope="tools" id={tool.title} name={tool.title} />
		</div>
		<h2 class="h4">
			<!-- The whole card is the link (its ::after covers the card); the pin buttons sit above it -->
			<a href={tool.href} class="after:absolute after:inset-0 after:rounded-container"
				>{tool.title}</a
			>
		</h2>
		<p class="text-sm text-muted">{tool.text}</p>
		<span
			class="mt-auto flex items-center gap-1 text-sm font-semibold text-accent"
			aria-hidden="true"
		>
			Open <ArrowRight class="size-4 transition-transform group-hover:translate-x-1" />
		</span>
	</li>
{/snippet}

<svelte:head>
	<title>Tools · Skill Issue</title>
</svelte:head>

<main class="page-enter mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8">
	<header class="flex flex-col gap-1">
		<h1 class="flex items-center gap-3 h2">
			<Wrench class="size-8 text-accent-icon" aria-hidden="true" /> Tools
		</h1>
		<p class="text-muted">Practice with no account needed.</p>
	</header>

	{#if sorted.pinned.length}
		<section class="flex flex-col gap-3" aria-labelledby="pinned-tools">
			<h2 id="pinned-tools" class="text-sm font-semibold text-muted">Pinned</h2>
			<ul class="grid gap-3 sm:grid-cols-2">
				{#each sorted.pinned as tool (tool.href)}{@render card(tool)}{/each}
			</ul>
		</section>
		<h2 class="text-sm font-semibold text-muted">All tools</h2>
	{/if}
	<ul class="grid gap-3 sm:grid-cols-2">
		{#each sorted.rest as tool (tool.href)}{@render card(tool)}{/each}
	</ul>
</main>
