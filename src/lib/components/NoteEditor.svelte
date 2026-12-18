<script lang="ts">
	import { tick } from 'svelte';
	import { Menu, Portal } from '@skeletonlabs/skeleton-svelte';
	import {
		Bold,
		ChevronDown,
		Heading,
		Highlighter,
		Italic,
		Lightbulb,
		List,
		Palette,
		Swords
	} from '@lucide/svelte';
	import ClearableTextarea from './ClearableTextarea.svelte';
	import NoteText from './NoteText.svelte';
	import { COLORS, EVALS, GLYPHS, applyFormat, type Glyph, type NoteColor } from '$lib/noteFormat';

	// The Notebook's note box: a toolbar for bold, italic, headings, lists, a key-idea callout,
	// the move on the board, move marks and evaluation signs (a Skeleton Menu), then the textarea
	// and a preview of how the note will read ($lib/noteFormat.ts). Cmd/Ctrl+B and +I work too.
	// `onchange` gets the whole note after every edit.
	let {
		id,
		value,
		placeholder,
		move,
		onchange
	}: {
		id: string;
		value: string;
		placeholder?: string;
		/** The move just played on the board, like "Ra7", for the Insert move button */
		move?: string;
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
		{ icon: List, label: 'Bulleted list', f: { prefix: '- ' } },
		{ icon: Lightbulb, label: 'Key idea (a callout)', f: { prefix: '> ' } },
		{ icon: Highlighter, label: 'Highlight', f: { wrap: '==' } }
	] as const;
	const COLOR_LIST = Object.entries(COLORS) as [NoteColor, string][];
	const SWATCH: Record<NoteColor, string> = {
		red: 'bg-error-500',
		green: 'bg-success-500',
		gold: 'bg-warning-500',
		accent: 'bg-primary-500'
	};
	const EVAL_SIGNS = Object.entries(EVALS) as [keyof typeof EVALS, string][];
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
		{#if move}
			<button
				type="button"
				class="btn btn-sm hover:preset-tonal"
				aria-label="Insert the move on the board, {move}"
				title="Insert the move on the board"
				onmousedown={(e) => e.preventDefault()}
				onclick={() => format({ insert: move })}
				><Swords class="size-4" aria-hidden="true" /><span class="font-semibold">{move}</span
				></button
			>
		{/if}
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
		<Menu onSelect={(d) => format({ color: d.value as NoteColor })}>
			<Menu.Trigger
				class="btn-icon btn-icon-sm hover:preset-tonal"
				aria-label="Text colour"
				title="Text colour"
				onmousedown={(e) => e.preventDefault()}
			>
				<Palette class="size-4" />
			</Menu.Trigger>
			<Portal>
				<Menu.Positioner class="z-50!">
					<Menu.Content class="card preset-filled-surface-100-900 p-1 shadow-xl">
						{#each COLOR_LIST as [color, name] (color)}
							<Menu.Item value={color} class="flex items-center gap-3 px-2 py-1.5">
								<Menu.ItemText class="flex items-center gap-3">
									<span class="size-3.5 rounded-full {SWATCH[color]}" aria-hidden="true"></span>
									<span class="text-sm">{name}</span>
								</Menu.ItemText>
							</Menu.Item>
						{/each}
					</Menu.Content>
				</Menu.Positioner>
			</Portal>
		</Menu>
		<span class="mx-1 h-5 w-px bg-surface-200-800" aria-hidden="true"></span>
		<Menu onSelect={(d) => format({ insert: d.value })}>
			<Menu.Trigger
				class="btn btn-sm hover:preset-tonal"
				title="Evaluation signs"
				onmousedown={(e) => e.preventDefault()}
			>
				<span class="font-semibold">±</span> Eval <ChevronDown class="size-3" aria-hidden="true" />
			</Menu.Trigger>
			<Portal>
				<Menu.Positioner class="z-50!">
					<Menu.Content class="card preset-filled-surface-100-900 p-1 shadow-xl">
						{#each EVAL_SIGNS as [sign, meaning] (sign)}
							<Menu.Item value={sign} class="flex items-center gap-3 px-2 py-1.5">
								<Menu.ItemText class="flex items-center gap-3">
									<span class="w-6 text-center font-semibold text-accent">{sign}</span>
									<span class="text-sm">{meaning}</span>
								</Menu.ItemText>
							</Menu.Item>
						{/each}
					</Menu.Content>
				</Menu.Positioner>
			</Portal>
		</Menu>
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
		**bold**, *italic*, ==highlight==, colours from the palette, “# ” a heading, “- ” a list, “> ” a
		key idea. Moves like Nf3 or exd5 stand out on their own; a mark right after one (Nf3!, Qd2?)
		colours it.
	</p>
</div>
