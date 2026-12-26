<script lang="ts">
	import { page } from '$app/state';
	import LichessStudy from '$lib/components/LichessStudy.svelte';
	import { BOSS_STUDIES } from '$lib/studies';
	import { resolve } from '$app/paths';
	import { Progress } from '@skeletonlabs/skeleton-svelte';
	import { ArrowLeft, Heart, RotateCcw, Skull, Swords, Trophy } from '@lucide/svelte';
	import type { Card } from '$lib/analysis';
	import { player } from '$lib/player.svelte';
	import { bosses, fightCards, HEARTS } from '$lib/bosses';
	import { TYPES, type BlunderType } from '$lib/tactics';
	import { POINTS } from '$lib/xp';
	import CardDrill from '$lib/components/CardDrill.svelte';
	import ComboMeter from '$lib/components/ComboMeter.svelte';
	import { useFocus } from '$lib/focus.svelte';

	// A boss fight ($lib/bosses.ts): a round of the boss's cards with 3 hearts. Each right answer
	// is a hit on the boss's HP; a miss costs a heart (and heals the boss, since the card goes back
	// to box 0). Get through the round with a heart left to win it; take the last of its HP to
	// beat the boss. ?type= picks the boss.
	const username = $derived(page.params.username ?? '');
	const type = $derived(page.url.searchParams.get('type') as BlunderType);
	const info = $derived(TYPES[type]);
	const boss = $derived(bosses(player.cards, player.progress).find((b) => b.type === type));
	const blundersHref = $derived(resolve('/u/[username]/blunders', { username }));

	let phase = $state<'ready' | 'fight' | 'won' | 'lost'>('ready');
	let queue = $state<Card[]>([]);
	let index = $state(0);
	let hearts = $state(HEARTS);
	let hpAtStart = $state(0);
	/** Bumped on each hit or miss, to replay the boss's shake or the hearts' flash */
	let hits = $state(0);
	let misses = $state(0);
	let answered = $state<boolean | null>(null);

	const card = $derived(queue[index]);
	// Phones: just the fight on screen while it runs
	useFocus(() => phase === 'fight');
	const dealt = $derived(Math.max(0, hpAtStart - (boss?.hp ?? 0)));

	function start() {
		queue = fightCards(player.cards, type, player.progress);
		index = 0;
		hearts = HEARTS;
		hpAtStart = boss?.hp ?? 0;
		answered = null;
		player.startRun();
		phase = 'fight';
	}

	function answer(right: boolean) {
		if (!card) return;
		player.answer(card, right);
		answered = right;
		if (right) hits += 1;
		else {
			hearts -= 1;
			misses += 1;
		}
	}

	function next() {
		answered = null;
		if (hearts <= 0) {
			phase = 'lost';
			return;
		}
		index += 1;
		if (index < queue.length) return;
		player.bonus(POINTS.round + (boss?.defeated ? POINTS.bossDefeated : 0));
		player.quest({ kind: 'fight' });
		phase = 'won';
	}
</script>

<svelte:head>
	<title>{info ? `Fight: ${info.label}` : 'Boss fight'} · Skill Issue</title>
</svelte:head>

<!-- The boss, its HP and (mid-fight) your hearts. compact: one tight row while fighting, so the
     board and the answer still fit on a phone screen -->
{#snippet bossPanel(compact = false)}
	{#if boss}
		<div
			class="flex items-center card border border-error-500/40 {compact
				? 'gap-3 p-2.5 md:gap-4 md:p-4'
				: 'gap-3 p-4 sm:gap-4'}"
		>
			{#key hits}
				<span
					class="flex shrink-0 items-center justify-center rounded-full preset-tonal {compact
						? 'size-10 md:size-14'
						: 'size-12 sm:size-14'} {hits ? 'shake' : ''}"
				>
					{#if boss.defeated}
						<Trophy class="size-7 text-tint-success" aria-hidden="true" />
					{:else}
						<Skull class="size-7 text-tint-error" aria-hidden="true" />
					{/if}
				</span>
			{/key}
			<div class="flex min-w-0 flex-1 flex-col gap-1.5">
				<div class="flex items-baseline justify-between gap-2">
					<h2 class="truncate font-semibold {compact ? 'text-base md:text-lg' : 'text-lg'}">
						{info.label}
					</h2>
					<span class="relative shrink-0 text-sm whitespace-nowrap text-muted tabular-nums">
						{boss.hp} / {boss.maxHp} HP
						{#key hits}
							{#if hits && answered}
								<span class="damage absolute -top-4 right-0 font-bold text-tint-error">−1</span>
							{/if}
						{/key}
					</span>
				</div>
				<Progress value={boss.hp} max={Math.max(1, boss.maxHp)} class="w-full">
					<Progress.Label class="sr-only">{info.label}: {boss.hp} of {boss.maxHp} HP</Progress.Label
					>
					<Progress.Track class="h-3">
						<Progress.Range class="bg-error-500 transition-[width] duration-500" />
					</Progress.Track>
				</Progress>
				{#if compact}
					<div class="flex items-center justify-between gap-2 text-xs text-muted">
						<span>Card {index + 1} of {queue.length}</span>
						{@render heartRow()}
					</div>
				{:else}
					<p class="text-xs text-muted">{boss.learned} of {boss.total} cards learned</p>
				{/if}
			</div>
		</div>
	{/if}
{/snippet}

{#snippet heartRow()}
	{#key misses}
		<span
			class="flex items-center gap-1 {misses ? 'hurt' : ''}"
			role="img"
			aria-label="{hearts} of {HEARTS} hearts left"
		>
			{#each Array.from({ length: HEARTS }, (_, i) => i) as i (i)}
				<Heart
					class="size-4 md:size-5 {i < hearts ? 'fill-current text-tint-error' : 'text-muted'}"
					aria-hidden="true"
				/>
			{/each}
		</span>
	{/key}
{/snippet}

<section class="flex flex-col gap-5">
	<a
		href={blundersHref}
		class="btn self-start btn-sm hover:preset-tonal {phase === 'fight' ? 'hidden md:flex' : ''}"
	>
		<ArrowLeft class="size-4" /> Bosses
	</a>

	{#if !info}
		<p class="card preset-filled-surface-100-900 p-5">No boss by that name.</p>
	{:else if !boss}
		<div class="flex flex-col items-start gap-3 card preset-filled-surface-100-900 p-5">
			<p>No {info.plural} in your cards yet, so there’s no one to fight here.</p>
			<a href={blundersHref} class="btn preset-accent">Find blunders</a>
		</div>
	{:else if phase === 'ready'}
		{@render bossPanel()}
		<div class="flex flex-col items-start gap-3 card preset-filled-surface-100-900 p-5">
			{#if boss.defeated}
				<p class="h4">Already defeated</p>
				<p class="text-muted">
					Every {info.label.toLowerCase()} card is learned. New ones from later games will bring it back.
				</p>
			{:else}
				<p class="h4">Ready to fight?</p>
				<p class="text-muted">{info.about}</p>
				<ul class="flex list-disc flex-col gap-1 pl-5 text-sm">
					<li>
						Up to {fightCards(player.cards, type, player.progress).length} of its cards. Each right answer
						is a hit.
					</li>
					<li>You have {HEARTS} hearts. A miss costs one, and the boss heals.</li>
					<li>
						Finish with a heart left for +{POINTS.round} XP, or +{POINTS.bossDefeated} more for taking
						its last HP.
					</li>
				</ul>
				<button type="button" class="btn preset-accent btn-lg" onclick={start}>
					<Swords class="size-5" /> Start fight
				</button>
			{/if}
		</div>
		{#if BOSS_STUDIES[type]}
			<div class="card preset-filled-surface-100-900 p-5">
				<LichessStudy link={BOSS_STUDIES[type]} heading="Train for it on Lichess" />
			</div>
		{/if}
	{:else if phase === 'won' || phase === 'lost'}
		{@render bossPanel()}
		<div class="flex flex-col items-start gap-3 card preset-filled-surface-100-900 p-5">
			{#if phase === 'won' && boss.defeated}
				<p class="flex items-center gap-2 h3">
					<Trophy class="size-7 text-tint-success" /> Boss defeated!
				</p>
				<p>Every {info.label.toLowerCase()} card is learned. That mistake is beaten, for now.</p>
			{:else if phase === 'won'}
				<p class="flex items-center gap-2 h4">
					<Swords class="size-6 text-accent-icon" /> Round won
				</p>
				<p>
					You dealt {dealt} damage. It has {boss.hp} HP left: cards come back over the next days, so the
					next round hits harder.
				</p>
			{:else}
				<p class="flex items-center gap-2 h4">
					<Skull class="size-6 text-tint-error" /> Out of hearts
				</p>
				<p>
					The cards you missed come back sooner, so you’ll see them again soon.
					{#if dealt}You still dealt {dealt} damage.{/if}
				</p>
			{/if}
			{#if player.run.xp}
				<p class="flex flex-wrap items-center gap-2">
					<span class="badge preset-accent font-semibold">+{player.run.xp} XP</span>
					{#if player.run.best > 1}<span class="text-sm text-muted"
							>Best combo: {player.run.best} in a row</span
						>{/if}
				</p>
			{/if}
			<div class="flex flex-wrap gap-2">
				{#if !boss.defeated}
					<button type="button" class="btn preset-accent" onclick={start}>
						<RotateCcw class="size-4" />
						{phase === 'won' ? 'Next round' : 'Try again'}
					</button>
				{/if}
				<a href={blundersHref} class="btn preset-tonal">All bosses</a>
			</div>
		</div>
	{:else if card}
		{@render bossPanel(true)}
		<ComboMeter run={player.run} />
		{#key index}
			<CardDrill
				{card}
				upcoming={hearts > 0 ? queue[index + 1] : undefined}
				onanswer={answer}
				onnext={next}
			/>
		{/key}
	{/if}
</section>

<style>
	/* A hit: the boss shakes and the damage floats up; a miss: the hearts flash */
	@media (prefers-reduced-motion: no-preference) {
		.shake {
			animation: shake 400ms ease-in-out;
		}
		.damage {
			animation: damage 900ms ease-out both;
		}
		.hurt {
			animation: hurt 500ms ease-in-out;
		}
	}
	.damage {
		opacity: 0;
	}
	@keyframes shake {
		20% {
			transform: translateX(-5px) rotate(-6deg);
		}
		40% {
			transform: translateX(5px) rotate(6deg);
		}
		60% {
			transform: translateX(-3px) rotate(-3deg);
		}
		80% {
			transform: translateX(3px);
		}
	}
	@keyframes damage {
		from {
			opacity: 1;
			transform: translateY(6px);
		}
		to {
			opacity: 0;
			transform: translateY(-10px);
		}
	}
	@keyframes hurt {
		25%,
		75% {
			transform: scale(1.15);
			opacity: 0.6;
		}
	}
</style>
