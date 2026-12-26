<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { Progress } from '@skeletonlabs/skeleton-svelte';
	import {
		BookOpen,
		CalendarCheck,
		Cpu,
		Flame,
		Layers,
		LoaderCircle,
		PartyPopper,
		Play
	} from '@lucide/svelte';
	import { player } from '$lib/player.svelte';
	import { buildSession, currentStreak, doneToday, type Step } from '$lib/daily';
	import SwipeAway from '$lib/components/SwipeAway.svelte';
	import CardDrill from '$lib/components/CardDrill.svelte';
	import LessonPlayer from '$lib/components/LessonPlayer.svelte';
	import ComboMeter from '$lib/components/ComboMeter.svelte';
	import { useFocus } from '$lib/focus.svelte';
	import LevelBar from '$lib/components/LevelBar.svelte';
	import BossCard from '$lib/components/BossCard.svelte';
	import QuestsCard from '$lib/components/QuestsCard.svelte';
	import ShareApp from '$lib/components/ShareApp.svelte';
	import Achievements from '$lib/components/Achievements.svelte';
	import RematchCard from '$lib/components/RematchCard.svelte';
	import { rematches } from '$lib/rematch';
	import { bosses, currentBoss } from '$lib/bosses';

	// Today's session: a handful of due blunder cards with an opening line or two mixed in.
	// Finishing it counts toward the streak.
	let steps = $state<Step[]>([]);
	let index = $state(0);
	let started = $state(false);
	let cardsRight = $state(0);
	let linesClean = $state(0);
	let lineDone = $state(false);

	const username = $derived(page.params.username ?? '');
	const plan = $derived(
		buildSession(player.cards, player.progress, player.openings, player.linesProgress)
	);
	const planCards = $derived(plan.filter((s) => s.kind === 'card').length);
	const planLines = $derived(plan.length - planCards);
	/** About a minute a card and two a line */
	const minutes = $derived(Math.max(1, planCards + planLines * 2));
	const streak = $derived(currentStreak(player.streak));
	const step = $derived(steps[index]);
	const doneCards = $derived(steps.filter((s) => s.kind === 'card').length);
	const doneLines = $derived(steps.length - doneCards);
	const finished = $derived(started && index >= steps.length);
	const ready = $derived(player.status === 'ready' && player.book);
	// Phones: just the session on screen while it runs
	useFocus(() => started && !finished);
	const boss = $derived(currentBoss(bosses(player.cards, player.progress)));
	// Today's quests, made once the games have loaded
	$effect(() => {
		if (ready) player.ensureQuests();
	});
	const quests = $derived(player.quests);
	const rematchCount = $derived(rematches(player.cards, player.games).length);

	function start() {
		steps = plan;
		index = 0;
		cardsRight = 0;
		linesClean = 0;
		lineDone = false;
		player.startRun();
		started = true;
	}

	function next() {
		lineDone = false;
		index += 1;
		if (index >= steps.length) player.finishDay();
	}

	const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
</script>

<svelte:head>
	<title>Today · Skill Issue</title>
</svelte:head>

<section class="flex flex-col gap-5">
	{#if !started}
		<div class="flex flex-col gap-4 card preset-filled-surface-100-900 p-5">
			<div class="flex flex-wrap items-center justify-between gap-3">
				<h2 class="flex items-center gap-2 h4">
					<CalendarCheck class="size-6 text-accent-icon" aria-hidden="true" /> Today’s session
				</h2>
				<span
					class="badge flex items-center gap-1.5 text-sm {streak
						? 'bg-warning-500/15'
						: 'preset-tonal'}"
				>
					<Flame class="size-4" />
					{streak ? `${plural(streak, 'day')} in a row` : 'No streak yet'}
				</span>
			</div>
			<!-- The level bar (tap for Rank & rewards) is in the player header just above -->
			<p class="text-muted">
				The blunder cards that are due and the opening lines that cost you most.
			</p>

			{#if !ready}
				<p class="flex items-center gap-2 text-muted">
					<LoaderCircle class="size-4 animate-spin" /> Loading your games…
				</p>
			{:else if !plan.length}
				<p class="font-semibold">
					{doneToday(player.streak)
						? 'Done for today. Come back tomorrow to keep the streak going.'
						: 'Nothing is due right now.'}
				</p>
			{:else}
				<ul class="flex flex-wrap gap-2 text-sm">
					{#if planCards}
						<li class="chip flex items-center gap-1.5 preset-tonal">
							<Layers class="size-4" />
							{plural(planCards, 'blunder card')}
						</li>
					{/if}
					{#if planLines}
						<li class="chip flex items-center gap-1.5 preset-tonal">
							<BookOpen class="size-4" />
							{plural(planLines, 'opening line')}
						</li>
					{/if}
					<li class="chip preset-tonal">About {minutes} min</li>
				</ul>
				<button type="button" class="btn self-start preset-accent btn-lg" onclick={start}>
					<Play class="size-5" />
					{doneToday(player.streak) ? 'Practice again' : 'Start'}
				</button>
			{/if}

			{#if ready && !player.cards.length}
				<div
					class="flex flex-col items-start gap-3 border-t border-surface-200-800 pt-4 text-sm sm:flex-row sm:items-center"
				>
					<p class="flex-1 text-muted">
						No blunder cards yet, so today is openings only. Let Stockfish check your games to add
						cards.
					</p>
					<a href={resolve('/u/[username]/blunders', { username })} class="btn preset-tonal btn-sm">
						<Cpu class="size-4" /> Find blunders
					</a>
				</div>
			{/if}
		</div>
		{#if quests}
			<QuestsCard day={quests} />
		{/if}
		{#if ready && boss}
			<BossCard {boss} />
		{/if}
		{#if ready && rematchCount}
			<RematchCard {username} results={player.rematches} games={rematchCount} />
		{/if}
		{#if ready}
			<Achievements />
		{/if}
	{:else if finished}
		<div class="flex flex-col items-start gap-3 card preset-filled-surface-100-900 p-5">
			<p class="flex items-center gap-2 h4">
				<PartyPopper class="size-6 text-accent-icon" /> Done for today
			</p>
			<p>
				{#if doneCards}{cardsRight} of {doneCards} cards right.{/if}
				{#if doneLines}{linesClean} of {doneLines} lines with no mistakes.{/if}
			</p>
			<p class="flex flex-wrap items-center gap-2">
				<span class="badge preset-accent font-semibold">+{player.run.xp} XP</span>
				{#if player.run.best > 1}<span class="text-sm text-muted"
						>Best combo: {player.run.best} in a row</span
					>{/if}
			</p>
			<LevelBar xp={player.xp} />
			<p class="flex items-center gap-1.5 font-semibold text-tint-warning">
				<Flame class="size-5" />
				{plural(currentStreak(player.streak), 'day')} in a row
			</p>
			<div class="flex flex-wrap gap-2">
				<a href={resolve('/u/[username]/blunders', { username })} class="btn preset-tonal"
					>Your blunders</a
				>
				<a href={resolve('/u/[username]', { username })} class="btn preset-tonal">Your openings</a>
			</div>
			<!-- The moment someone has just had a good session is when they'd tell a friend -->
			<p class="flex flex-wrap items-center gap-1 text-sm text-muted">
				Know someone who keeps losing the same way? <ShareApp label="Share the app" />
			</p>
		</div>
	{:else if step}
		<Progress value={index} max={steps.length} class="flex flex-col gap-1.5">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<Progress.Label class="text-sm text-muted"
					>Step {index + 1} of {steps.length}</Progress.Label
				>
				<ComboMeter run={player.run} />
			</div>
			<Progress.Track class="h-2">
				<Progress.Range class="bg-primary-500 transition-[width] duration-300" />
			</Progress.Track>
		</Progress>

		{#key index}
			{#if step.kind === 'card'}
				{@const card = step.card}
				{@const after = steps[index + 1]}
				<CardDrill
					{card}
					upcoming={after?.kind === 'card' ? after.card : undefined}
					onanswer={(right) => {
						player.answer(card, right);
						if (right) cardsRight += 1;
					}}
					onnext={next}
				/>
			{:else}
				{@const { line, color } = step}
				{@const after = steps[index + 1]}
				<SwipeAway enabled={lineDone} onswipe={next} mouseFrom="div[data-board]">
					<div class="flex flex-col gap-5">
						<div class="flex flex-col gap-1">
							<p class="text-sm text-muted">
								Opening practice · {line.family} as {color === 'white' ? 'White' : 'Black'}
							</p>
							<h2 class="h4">{line.variation}</h2>
							<p class="text-sm text-muted">Play your side of the line from memory.</p>
						</div>
						<LessonPlayer
							{line}
							{color}
							startMode="practice"
							onfinish={(mistakes) => {
								if (lineDone) return; // only the first run counts
								player.answerLine(color, line.id, mistakes === 0);
								if (mistakes === 0) linesClean += 1;
								lineDone = true;
							}}
						/>
						<div class="flex flex-wrap gap-2">
							<button type="button" class="btn preset-accent" disabled={!lineDone} onclick={next}>
								Next
							</button>
							{#if !lineDone}
								<button type="button" class="btn preset-tonal" onclick={next}>Skip</button>
							{/if}
						</div>
					</div>
					{#snippet under()}
						{#if after?.kind === 'card'}<CardDrill card={after.card} waiting />{/if}
					{/snippet}
				</SwipeAway>
			{/if}
		{/key}
	{/if}
</section>
