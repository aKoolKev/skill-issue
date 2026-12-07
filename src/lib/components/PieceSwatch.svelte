<script lang="ts">
	import { pieceUrl } from '$lib/ranks';

	// A piece set's preview: its white knight and black king side by side
	let { id, class: className = '' }: { id: string; class?: string } = $props();
</script>

<span class="flex items-center justify-center {className}" aria-hidden="true">
	<img src={pieceUrl(id, 'w', 'N')} alt="" class="h-full w-1/2 object-contain" />
	<img src={pieceUrl(id, 'b', 'K')} alt="" class="h-full w-1/2 object-contain" />
</span>
