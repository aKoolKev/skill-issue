<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import PinControls from '$lib/components/PinControls.svelte';
	import { pins } from '$lib/pins.svelte';
	import { pinnedFirst } from '$lib/pins';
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

	// Small tools around the board, open to everyone: no account or linked games needed
	const tools = [
		{
			href: resolve('/notebook'),
			icon: NotebookText,
			title: 'Notebook',
			text: 'Set up any position by hand, play a line from it and write a note on every move. Then play it through like a lesson, or get quizzed: find your moves while the other side answers from your notes.'
		},
		{
			href: resolve('/tools/threats'),
			icon: ShieldAlert,
			title: 'Threat spotter',
			text: 'You just played a move that loses something: find how your opponent punishes it before they do. Real positions from Lichess puzzles, so the check “what does my move allow?” becomes a habit.'
		},
		{
			href: resolve('/tools/woodpecker'),
			icon: Bird,
			title: 'Woodpecker',
			text: 'One set of puzzles, solved again and again, each round in about half the time. By the third pass you stop working tactics out and start seeing them. Your times and clean solves for every cycle.'
		},
		{
			href: resolve('/tools/calculate'),
			icon: Brain,
			title: 'Calculation drill',
			text: 'A forcing line three or more moves deep. The pieces stay put: work it out in your head, type the whole line, then check it move by move. Builds the habit of calculating before you touch a piece.'
		},
		{
			href: resolve('/tools/guess'),
			icon: ScanEye,
			title: 'Guess the move',
			text: 'Play through a real master game from one side and guess each move before it’s shown. Stockfish gives part marks when yours is as good. Trains quiet moves and plans, the part of chess puzzles skip.'
		},
		{
			href: resolve('/tools/endgames'),
			icon: Crown,
			title: 'Endgame trainer',
			text: 'Mate with a queen or a rook, win king and pawn endings with the opposition, build the Lucena bridge, hold the Philidor. Against Stockfish at full strength, with the idea behind each one.'
		},
		{
			href: resolve('/tools/openings'),
			icon: BookOpenCheck,
			title: 'Opening drill',
			text: 'Play your side of any opening while the other side answers from the book, a different line each time. Leave the book and you see its moves and try again, until the theory runs out.'
		},
		{
			href: resolve('/tools/vision'),
			icon: Crosshair,
			title: 'Board vision',
			text: 'Find or name squares against the clock, from White’s side or Black’s, with no letters or numbers on the board. Seeing “Nf3” on the board without thinking speeds up every calculation.'
		},
		{
			href: resolve('/tools/board'),
			icon: NotebookPen,
			title: 'Board and notation',
			text: 'Move the pieces for both sides or play Stockfish, from the start or any position. The moves, the PGN and the FEN update as you play, ready to copy into chess.com, Lichess or anywhere else.'
		},
		{
			href: resolve('/tools/clock'),
			icon: TimerReset,
			title: 'Chess clock',
			text: 'A two-sided clock for games over the board, with the usual time controls or your own. The far half turns upside down so your opponent can read it, and the screen stays on while it runs.'
		}
	];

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
