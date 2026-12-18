<script lang="ts">
	import { Share2 } from '@lucide/svelte';
	import { page } from '$app/state';
	import { toaster } from '$lib/toaster';

	// Tells a friend about the app: the phone's share sheet where there is one, otherwise the link
	// is copied. Always the home page, never the page you're on (yours may be a private one).
	let { label = 'Share Skill Issue', class: className = '' }: { label?: string; class?: string } =
		$props();

	async function share() {
		const url = page.url.origin;
		const text = 'Free chess training built from your own games: your blunders become flashcards.';
		if (navigator.share) {
			try {
				await navigator.share({ title: 'Skill Issue', text, url });
			} catch (e) {
				// Closing the share sheet isn't an error
				if (e instanceof DOMException && e.name === 'AbortError') return;
				await copy(url);
			}
			return;
		}
		await copy(url);
	}

	async function copy(url: string) {
		try {
			await navigator.clipboard.writeText(url);
			toaster.success({ title: 'Link copied', description: 'Paste it anywhere to share.' });
		} catch {
			toaster.create({ title: 'Share this link', description: url });
		}
	}
</script>

<button type="button" class="btn btn-sm hover:preset-tonal {className}" onclick={share}>
	<Share2 class="size-4" aria-hidden="true" />
	{label}
</button>
