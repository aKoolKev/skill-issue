<script lang="ts">
	import { tick } from 'svelte';
	import { Bold, Heading, Italic, List } from '@lucide/svelte';
	import ClearableTextarea from './ClearableTextarea.svelte';
	import NoteText from './NoteText.svelte';
	import { GLYPHS, applyFormat, type Glyph } from '$lib/noteFormat';

	// The Notebook's note box: a toolbar for bold, italic, headings, lists and move marks
	// ($lib/noteFormat.ts), the textarea, and a preview of how the note will read. Cmd/Ctrl+B and
	// +I work too. `onchange` gets the whole note after every edit.
	let {
		id,
		value,
		placeholder,
		onchange
	}: {
		id: string;
		value: string;
		placeholder?: string;
		onchange: (note: string) => void;
	} = $props();

	let ref = $state<HTMLTextAreaElement>();

	async function format(f: Parameters<typeof applyFormat>[3]) {
		if (!ref) return;
		const next = applyFormat(value, ref.selectionStart, ref.selectionEnd, f);
		onchange(next.text);
		await tick();
		ref.focus();
		ref.setSelectionRange(next.start, next.end);
	}

	function onkeydown(event: KeyboardEvent) {
		if (!(event.metaKey || event.ctrlKey)) return;
		const key = event.key.toLowerCase();
		if (key === 'b' || key === 'i') {
			event.preventDefault();
			void format({ wrap: key === 'b' ? '**' : '*' });
		}
	}

	const TOOLS = [
		{ icon: Bold, label: 'Bold (⌘B)', f: { wrap: '**' } },
		{ icon: Italic, label: 'Italic (⌘I)', f: { wrap: '*' } },
		{ icon: Heading, label: 'Heading', f: { prefix: '# ' } },
		{ icon: List, label: 'Bulleted list', f: { prefix: '- ' } }
	] as const;
	const MARKS = Object.keys(GLYPHS) as Glyph[];
</script>

<div class="flex flex-col gap-2">
	<div class="flex flex-wrap items-center gap-1" role="toolbar" aria-label="Formatting">
		{#each TOOLS as tool (tool.label)}
			<button
				type="button"
				class="btn-icon btn-icon-sm hover:preset-tonal"
				aria-label={tool.label}
				title={tool.label}
				onmousedown={(e) => e.preventDefault()}
				onclick={() => format(tool.f)}><tool.icon class="size-4" /></button
			>
		{/each}
		<span class="mx-1 h-5 w-px bg-surface-200-800" aria-hidden="true"></span>
		{#each MARKS as mark (mark)}
			<button
				type="button"
				class="btn min-w-8 px-1.5 font-mono font-semibold btn-sm hover:preset-tonal"
				aria-label="Mark the move: {GLYPHS[mark]} ({mark})"
				title="{GLYPHS[mark]} ({mark}), right after a move"
				onmousedown={(e) => e.preventDefault()}
				onclick={() => format({ insert: mark })}>{mark}</button
			>
		{/each}
	</div>
	<ClearableTextarea
		{id}
		bind:ref
		clearLabel="Clear the note"
		{placeholder}
		rows={4}
		{value}
		oninput={(e) => onchange(e.currentTarget.value)}
		onclear={() => onchange('')}
		{onkeydown}
	/>
	{#if value.trim()}
		<div class="rounded-base border border-dashed border-surface-300-700 p-3">
			<p class="mb-1 text-xs font-semibold tracking-wide text-muted uppercase">Preview</p>
			<NoteText note={value} />
		</div>
	{/if}
	<p class="text-xs text-muted">
		**bold**, *italic*, “# ” for a heading, “- ” for a list. Moves like Nf3 or exd5 stand out on
		their own; a mark right after one (Nf3!, Qd2?) colours it.
	</p>
</div>
