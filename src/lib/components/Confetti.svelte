<script lang="ts">
	// A burst of confetti from the top of its parent (which needs position: relative), for a level
	// up or a win. Pure CSS; nothing shows for anyone who asked for reduced motion.
	const COLORS = ['bg-primary-500', 'bg-success-500', 'bg-warning-500', 'bg-error-500'];
	const pieces = Array.from({ length: 28 }, (_, i) => ({
		x: Math.round((Math.random() - 0.5) * 340),
		y: Math.round(120 + Math.random() * 200),
		spin: Math.round((Math.random() - 0.5) * 1080),
		delay: Math.round(Math.random() * 180),
		color: COLORS[i % COLORS.length],
		wide: i % 3 === 0
	}));
</script>

<div class="pointer-events-none absolute inset-x-0 top-0 h-0 overflow-visible" aria-hidden="true">
	{#each pieces as piece, i (i)}
		<span
			class="piece absolute top-0 left-1/2 rounded-xs {piece.color} {piece.wide
				? 'h-1.5 w-3'
				: 'h-2.5 w-1.5'}"
			style:--x="{piece.x}px"
			style:--y="{piece.y}px"
			style:--spin="{piece.spin}deg"
			style:animation-delay="{piece.delay}ms"
		></span>
	{/each}
</div>

<style>
	.piece {
		opacity: 0;
	}
	@media (prefers-reduced-motion: no-preference) {
		.piece {
			animation: burst 1.6s cubic-bezier(0.15, 0.7, 0.3, 1) both;
		}
	}
	@keyframes burst {
		0% {
			opacity: 1;
			transform: translate(-50%, 0) rotate(0);
		}
		70% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--x)), var(--y)) rotate(var(--spin));
		}
	}
</style>
