<script lang="ts">
	import type { BoardTheme } from '$lib/ranks';

	// A tiny 4x4 checker in a board theme's colors, for picking one. The colors are the board's own
	// (fixed), set inline.
	let { board, class: className = 'size-12' }: { board: BoardTheme; class?: string } = $props();
</script>

<span
	class="block shrink-0 overflow-hidden rounded-base {className}"
	style:background-color={board.light}
	style:background-image="repeating-conic-gradient({board.dark} 0 25%, {board.light} 0 50%)"
	style:background-size="50% 50%"
	aria-hidden="true"
></span>
