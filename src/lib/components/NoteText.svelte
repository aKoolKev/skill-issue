<script lang="ts">
	import { GLYPHS, parseNote, type Glyph, type Inline } from '$lib/noteFormat';

	// A Notebook note, formatted ($lib/noteFormat.ts): headings, lists, bold, italic, and moves
	// set apart, coloured by their mark (!, ?, !! ...). Built from parsed pieces, never raw HTML.
	let { note, class: className = '' }: { note: string; class?: string } = $props();

	const blocks = $derived(parseNote(note));
	const TONE: Record<Glyph, string> = {
		'!!': 'text-accent',
		'!': 'text-tint-success',
		'!?': 'text-tint-primary',
		'?!': 'text-tint-warning',
		'?': 'text-tint-warning',
		'??': 'text-tint-error'
	};
</script>

{#snippet inline(parts: Inline[])}
	{#each parts as part, i (i)}
		{#if part.kind === 'bold'}<strong class="font-semibold">{part.text}</strong
			>{:else if part.kind === 'italic'}<em>{part.text}</em>{:else if part.kind === 'move'}<span
				class="rounded-base preset-tonal px-1 font-semibold whitespace-nowrap {part.glyph
					? TONE[part.glyph]
					: ''}"
				title={part.glyph ? GLYPHS[part.glyph] : undefined}
				>{part.text}{#if part.glyph}<span aria-label=" ({GLYPHS[part.glyph]})">{part.glyph}</span
					>{/if}</span
			>{:else}{part.text}{/if}
	{/each}
{/snippet}

<div class="flex flex-col gap-2 leading-relaxed {className}">
	{#each blocks as block, i (i)}
		{#if block.kind === 'heading'}
			<p class="h6">{@render inline(block.inline)}</p>
		{:else if block.kind === 'list'}
			<ul class="flex list-disc flex-col gap-1 pl-5">
				{#each block.items as item, j (j)}
					<li>{@render inline(item)}</li>
				{/each}
			</ul>
		{:else}
			<p>
				{#each block.lines as line, j (j)}
					{#if j}<br />{/if}{@render inline(line)}
				{/each}
			</p>
		{/if}
	{/each}
</div>
