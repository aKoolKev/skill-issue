<script lang="ts">
	import { resolve } from '$app/paths';
	import {
		ArrowRight,
		BookOpen,
		ChartNoAxesCombined,
		CalendarCheck,
		ChartPie,
		Cpu,
		Layers,
		Library,
		Link,
		Lock,
		History,
		TrendingDown,
		Wrench,
		Zap
	} from '@lucide/svelte';
	import { CONCEPTS } from '$lib/data/library';
	import { APP_NAME } from '$lib/title';

	// The signed-out home page: what the app is, for visitors before they sign up.
	// Keep it in step with what the app does (CLAUDE.md): pitch the best features, don't list
	// everything. The call to action is an account: it's where your chess account gets linked.
	// The login page opened on Create account
	const signUp = resolve('/login') + '?mode=signup';

	const TAGLINE = 'It’s not bad luck. It’s a skill issue.';
	const PITCH =
		'Link your chess.com or Lichess account. Your blunders become flashcards you drill until they stick, and your openings become lessons for the lines you actually play.';

	const steps = [
		{
			icon: Link,
			title: 'Link your account',
			text: 'Make a free account and type your chess.com or Lichess username. Your last six months of games load in seconds.'
		},
		{
			icon: Cpu,
			title: 'Stockfish checks every move',
			text: 'Right in your browser. It finds the moves that lost the game and sorts them into patterns.'
		},
		{
			icon: CalendarCheck,
			title: 'Practice ten minutes a day',
			text: 'Your own mistakes come back as puzzles until you stop making them.'
		}
	];

	// Six cards (a 3-wide grid on wider screens): the app's best features
	const features = [
		{
			icon: Layers,
			title: 'Blunder flashcards',
			text: 'Every move that threw a game becomes a card: the position, and you find the move you missed. Write down what you were thinking first, then see it next to the engine’s idea. Get it wrong and the board plays out how your move gets punished. Cards you miss come back sooner, like Anki.'
		},
		{
			icon: ChartPie,
			title: 'Your blunder patterns',
			text: 'Each mistake is tagged: hung piece, allowed fork, missed tactic, missed mate, and wins you let slip. Each kind is a boss you fight with 3 hearts: right answers hit it, misses heal it. And you see whether it’s the opening, middlegame or endgame, and whether your clock is to blame: low on time, or moving too fast.'
		},
		{
			icon: History,
			title: 'Rematch Past You',
			text: 'Jump back into a game you lost, just before your blunder, against an engine set near that opponent’s rating. Do better than you did then and you win.'
		},
		{
			icon: BookOpen,
			title: 'Opening lessons',
			text: 'Every opening you actually play, as White and as Black, with your record in each line. Step through it, then play it from memory.'
		},
		{
			icon: TrendingDown,
			title: 'Openings that cost you',
			text: 'Openings ranked by points lost against what your rating says you should score, and the exact move where you keep leaving the book, next to the moves theory plays instead.'
		},
		{
			icon: ChartNoAxesCombined,
			title: 'Stats that tell you something',
			text: 'Your rating over time, how your wins and losses end, how you do by colour, opponent and time of day, and plain-words takeaways like “a third of your losses are on time”.'
		},
		{
			icon: Zap,
			title: 'Daily session, streak and XP',
			text: 'One short session mixes the cards that are due with the lines that hurt most, plus three daily quests for bonus XP. Right answers earn XP, combos multiply it, and levelling up earns chess ranks, new board colors and piece sets. Achievements mark the milestones.'
		}
	];
</script>

<div class="flex w-full flex-col items-center gap-12">
	<!-- Hero: rises in on load, and zooms back and fades as you scroll on (see the styles below).
	     Signing up is the call to action, so it sits right under the pitch. -->
	<header class="hero flex w-full max-w-2xl flex-col items-center gap-4 pt-6 text-center sm:pt-10">
		<div class="flex flex-col items-center gap-2">
			<h1 class="intro h1" style:--i={0}>{APP_NAME}</h1>
			<p class="intro h4 font-semibold text-balance" style:--i={1}>{TAGLINE}</p>
		</div>
		<p class="intro max-w-xl text-balance text-muted" style:--i={2}>{PITCH}</p>
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved, plus a query -->
		<a href={signUp} class="intro btn preset-accent btn-lg" style:--i={3}>
			Get started
			<ArrowRight class="size-5" />
		</a>
	</header>

	<!-- Why: the pitch -->
	<section
		aria-labelledby="why-heading"
		class="reveal flex max-w-2xl flex-col items-center gap-3 text-center"
	>
		<h2 id="why-heading" class="h3 text-balance">You keep losing the same way.</h2>
		<p class="text-balance text-muted">
			Most games aren’t lost to brilliant play. They’re lost to the same few mistakes, made again
			and again: a hung knight, a missed fork, an opening you never learned past move six. Generic
			puzzles and videos don’t know which mistakes are yours. {APP_NAME} does, because it learns them
			from your own games.
		</p>
	</section>

	<!-- How it works -->
	<section aria-labelledby="how-heading" class="flex w-full flex-col gap-4">
		<h2 id="how-heading" class="reveal text-center h4">How it works</h2>
		<ol class="grid gap-4 sm:grid-cols-3">
			{#each steps as step, i (step.title)}
				<li class="reveal flex flex-col items-center gap-2 p-2 text-center">
					<span
						class="flex size-10 items-center justify-center rounded-full preset-accent font-bold"
						>{i + 1}</span
					>
					<step.icon class="size-5 text-accent-icon" aria-hidden="true" />
					<h3 class="text-lg font-semibold">{step.title}</h3>
					<p class="text-sm text-muted">{step.text}</p>
				</li>
			{/each}
		</ol>
	</section>

	<!-- The best features -->
	<section aria-labelledby="features-heading" class="flex w-full flex-col gap-4">
		<h2 id="features-heading" class="reveal text-center h4">Everything you get</h2>
		<div class="grid w-full gap-3 sm:grid-cols-2 lg:grid-cols-3">
			{#each features as feature (feature.title)}
				<div class="reveal flex flex-col gap-2 card preset-filled-surface-100-900 p-4">
					<span class="flex size-10 items-center justify-center rounded-full preset-tonal">
						<feature.icon class="size-5 text-accent-icon" aria-hidden="true" />
					</span>
					<h3 class="text-lg font-semibold">{feature.title}</h3>
					<p class="text-sm text-muted">{feature.text}</p>
				</div>
			{/each}
		</div>
	</section>

	<!-- The library: open to everyone -->
	<a
		href={resolve('/library')}
		class="reveal flex w-full flex-col gap-2 card border border-surface-200-800 p-5 transition-colors hover:preset-tonal sm:flex-row sm:items-center sm:gap-4"
	>
		<Library class="size-6 shrink-0 text-accent-icon" aria-hidden="true" />
		<div class="flex flex-col gap-1">
			<h2 class="h5">The library</h2>
			<p class="text-sm text-muted">
				Forks, pins, back-rank mates, outposts, the Lucena position: {CONCEPTS.length} ideas every player
				should know, with examples, puzzles, a quiz and Lichess Practice lessons, plus the openings and
				defences to learn first. Free to read without an account.
			</p>
		</div>
	</a>

	<!-- The tools: open to everyone too -->
	<a
		href={resolve('/tools')}
		class="reveal -mt-8 flex w-full flex-col gap-2 card border border-surface-200-800 p-5 transition-colors hover:preset-tonal sm:flex-row sm:items-center sm:gap-4"
	>
		<Wrench class="size-6 shrink-0 text-accent-icon" aria-hidden="true" />
		<div class="flex flex-col gap-1">
			<h2 class="h5">Tools</h2>
			<p class="text-sm text-muted">
				Drills for the skills that win games: spot the threat your last move allowed, calculate a
				forcing line in your head, solve one puzzle set again and again until the tactics come on
				sight (the Woodpecker Method), guess the moves of a real master game, beat Stockfish in the
				endgames everyone should know, and play openings against the book. Keep a notebook: set up
				any position, write why each move works, then get quizzed on it, and it comes back for
				review just before you'd forget. Plus board vision with a heatmap of the squares you miss, a
				board that writes the PGN, and a chess clock. No account needed.
			</p>
		</div>
	</a>

	<!-- Closing: free, and the account is what keeps it all -->
	<section
		aria-labelledby="free-heading"
		class="reveal flex max-w-lg flex-col items-center gap-3 pb-8 text-center"
	>
		<Lock class="size-5 text-accent-icon" aria-hidden="true" />
		<h2 id="free-heading" class="h3 text-balance">Free, and yours on every device</h2>
		<p class="text-sm text-balance text-muted">
			The engine runs in your browser, so it costs nothing to check your games. Your cards, streak
			and XP are saved to your account and follow you to every device.
		</p>
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved, plus a query -->
		<a href={signUp} class="cta btn preset-accent">
			Get started, it’s free
			<ArrowRight class="arrow size-4" />
		</a>
	</section>
</div>

<style>
	/* Scroll animations, in the spirit of a product page: what's in the middle of the screen is
	   in focus, what's coming focuses in, and what's leaving drifts back.
	   - .intro: the hero's lines rise in one after another when the page opens
	   - .hero: zooms back and fades as it scrolls up and away
	   - .reveal: fades, grows and sharpens as it scrolls into view, and fades back as it leaves
	   Scroll-driven (animation-timeline: view()), so the browser runs them off the scroll
	   position with no JavaScript. Browsers without it, and anyone who asked for reduced
	   motion, get the page as is, with nothing hidden. */
	@media (prefers-reduced-motion: no-preference) {
		.intro {
			animation: intro 500ms cubic-bezier(0.2, 0.7, 0.2, 1) both;
			animation-delay: calc(var(--i) * 110ms);
		}

		/* The closing button: a slow glow that breathes, and a light sweep every few seconds */
		.cta {
			animation: glow 2.8s ease-in-out infinite;
		}
		.cta::after {
			animation: shine 3.6s ease-in-out 1s infinite;
		}
		.cta:hover {
			transform: translateY(-2px) scale(1.03);
		}
		.cta:hover :global(.arrow) {
			transform: translateX(4px);
		}

		@supports (animation-timeline: view()) {
			.hero {
				animation: hero-out linear both;
				animation-timeline: view();
				animation-range: exit 0% exit 100%;
			}

			/* Two animations: in while entering, out while leaving. The out one only fills
			   forwards, so before it starts it doesn't undo the in one. The in one finishes 40%
			   of the way into its entry: things at the very bottom of the page can't scroll any
			   higher, and a tall one shouldn't stay faded while half of it is showing. No blur
			   on these: on something partly on screen it looks like a rendering glitch. */
			.reveal {
				animation:
					reveal-in linear both,
					reveal-out linear forwards;
				animation-timeline: view(), view();
				animation-range:
					entry 0% entry 40%,
					exit 20% exit 100%;
			}
		}
	}

	/* Room for the sweep, kept inside the button's rounded corners */
	.cta {
		position: relative;
		overflow: hidden;
		transition: transform 200ms ease;
	}
	.cta :global(.arrow) {
		transition: transform 200ms ease;
	}
	/* The sweep: a soft band of the button's text color, off to the left until it plays */
	.cta::after {
		content: '';
		position: absolute;
		inset: 0;
		pointer-events: none;
		background: linear-gradient(
			110deg,
			transparent 35%,
			color-mix(in oklab, currentColor 35%, transparent) 50%,
			transparent 65%
		);
		transform: translateX(-120%);
	}

	@keyframes glow {
		0%,
		100% {
			box-shadow: 0 0 0 0 color-mix(in oklab, var(--color-primary-500) 0%, transparent);
		}
		50% {
			box-shadow: 0 0 28px 4px color-mix(in oklab, var(--color-primary-500) 45%, transparent);
		}
	}

	@keyframes shine {
		0% {
			transform: translateX(-120%);
		}
		45%,
		100% {
			transform: translateX(120%);
		}
	}

	@keyframes intro {
		from {
			opacity: 0;
			transform: translateY(24px);
			filter: blur(6px);
		}
	}

	@keyframes hero-out {
		to {
			opacity: 0;
			transform: scale(0.88);
		}
	}

	@keyframes reveal-in {
		from {
			opacity: 0;
			transform: translateY(48px) scale(0.92);
		}
	}

	@keyframes reveal-out {
		to {
			opacity: 0.25;
			transform: scale(0.96);
		}
	}
</style>
