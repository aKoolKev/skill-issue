<script>
	import { resolve } from '$app/paths';
	import { CONTACT_EMAIL } from '$lib/contact';
	import { APP_NAME, pageTitle } from '$lib/title';
</script>

<svelte:head><title>{pageTitle('Privacy Policy')}</title></svelte:head>

<article class="mx-auto max-w-prose space-y-4 p-6">
	<h1 class="h2">Privacy Policy</h1>
	<p class="text-muted">Last updated: December 18, 2026</p>

	<p>We collect only what {APP_NAME} needs to work. We don't sell your data or show ads.</p>

	<!-- Update this list when the app stores something new (a recipe's card says what it adds) -->
	<h2 class="h4">What we store</h2>
	<ul class="list-disc space-y-1 pl-6">
		<li><strong>Account:</strong> your email, name, username and a hashed password.</li>
		<li><strong>Settings:</strong> your color theme.</li>
		<li>
			<strong>Chess account and progress:</strong> the chess.com or Lichess username you link, and for
			it the blunder cards found, your answers, opening practice, streak and XP, so they follow you to
			other devices.
		</li>
		<li>
			<strong>Page view counts:</strong> how many times each kind of page (like “a Library topic”) is
			opened per day, and whether it started a visit, to see how much the app is used. Only the totals
			are kept: no cookie, no IP address, no username and nothing that links a view to you. Browsers set
			to Do Not Track or Global Privacy Control aren't counted.
		</li>
	</ul>

	<h2 class="h4">On your device</h2>
	<ul class="list-disc space-y-1 pl-6">
		<li>A sign-in cookie.</li>
		<li>Light or dark mode, kept in your browser's storage.</li>
		<li>
			Your chess.com or Lichess games, Stockfish's results, your flashcard progress, streak and XP,
			kept in your browser (IndexedDB) as well as in your account, so the app works quickly.
		</li>
		<li>No tracking or advertising cookies, and no third-party analytics.</li>
	</ul>

	<h2 class="h4">Who else handles it</h2>
	<ul class="list-disc space-y-1 pl-6">
		<li><strong>Neon:</strong> database and sign-in.</li>
		<li><strong>Netlify:</strong> hosts the app.</li>
		<li>
			<strong>chess.com and Lichess:</strong> your browser asks their public APIs for the games of the
			account you linked. We don't send them anything about you. Library and boss pages can show a Lichess
			Practice lesson; it loads from lichess.org only when you tap Load the lesson.
		</li>
	</ul>

	<h2 class="h4">Who can see your data</h2>
	<p>Only you. Others can find you only by your username, never your name or email.</p>

	<h2 class="h4">Keeping and deleting</h2>
	<p>
		We keep your data while your account exists. Deleting your account from your Profile page
		removes it and everything in it.
	</p>

	<h2 class="h4">Your rights</h2>
	<p>
		You can see and change your data in the app, and delete it at any time. For anything else, like
		a copy of your data, email us.
	</p>

	<h2 class="h4">Children</h2>
	<p>{APP_NAME} isn't meant for children under 13, and we don't knowingly collect their data.</p>

	<h2 class="h4">Changes</h2>
	<p>We may update this policy. The date at the top shows the latest version.</p>

	<h2 class="h4">Contact</h2>
	<p>
		Email <a class="anchor" href="mailto:{CONTACT_EMAIL}">{CONTACT_EMAIL}</a>.
	</p>
	<p>See also the <a class="anchor" href={resolve('/terms')}>Terms of Service</a>.</p>
</article>
