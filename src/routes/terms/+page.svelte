<script>
	import { resolve } from '$app/paths';
	import { CONTACT_EMAIL } from '$lib/contact';
	import { APP_NAME, pageTitle } from '$lib/title';
</script>

<svelte:head><title>{pageTitle('Terms of Service')}</title></svelte:head>

<article class="mx-auto max-w-prose space-y-4 p-6">
	<h1 class="h2">Terms of Service</h1>
	<p class="text-muted">Last updated: December 5, 2026</p>

	<p>By using {APP_NAME} you agree to these terms. If you don't agree, please don't use it.</p>

	<h2 class="h4">The service</h2>
	<p>
		{APP_NAME} is free. It's offered as-is, and features may change or be removed at any time.
	</p>

	<h2 class="h4">Your account</h2>
	<ul class="list-disc space-y-1 pl-6">
		<li>You must be at least 13 years old to use {APP_NAME}.</li>
		<li>Keep your password safe. You're responsible for what happens under your account.</li>
		<li>You can delete your account at any time from your Profile page.</li>
	</ul>

	<h2 class="h4">Your content</h2>
	<ul class="list-disc space-y-1 pl-6">
		<li>What you add stays yours. We only store and show it so the app can work.</li>
	</ul>

	<h2 class="h4">Acceptable use</h2>
	<p>Don't use {APP_NAME} to:</p>
	<ul class="list-disc space-y-1 pl-6">
		<li>break the law or harass, threaten or impersonate anyone</li>
		<li>upload content you don't have the right to share, or anything illegal or abusive</li>
		<li>try to get into other people's accounts or data, or disrupt or overload the service</li>
	</ul>
	<p>We may suspend or delete accounts that break these rules.</p>

	<h2 class="h4">No warranty</h2>
	<p>
		{APP_NAME} is provided "as is" and "as available", without warranties of any kind. We don't promise
		it will always be available, error-free, or that data will never be lost. Keep your own copy of anything
		important.
	</p>

	<h2 class="h4">Limitation of liability</h2>
	<p>
		To the fullest extent the law allows, {APP_NAME} and its maker are not liable for any indirect, incidental
		or consequential damages, or for lost data, profits or time, arising from your use of the service.
		Because the service is free, our total liability to you is limited to $0.
	</p>

	<h2 class="h4">Changes</h2>
	<p>
		We may update these terms. The date at the top shows the latest version. Continuing to use
		{APP_NAME} after a change means you accept it.
	</p>

	<h2 class="h4">Law</h2>
	<p>These terms are governed by the laws of the place where {APP_NAME}'s operator lives.</p>

	<h2 class="h4">Contact</h2>
	<p>
		Questions? Email <a class="anchor" href="mailto:{CONTACT_EMAIL}">{CONTACT_EMAIL}</a>.
	</p>
	<p>See also the <a class="anchor" href={resolve('/privacy')}>Privacy Policy</a>.</p>
</article>
