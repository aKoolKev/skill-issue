// Focus mode: while a drill is on screen (a review, a boss fight, today's session), phones hide
// the player header, time control and tabs, so the board and the answer fit on one screen.
// A page turns it on with useFocus(() => sessionRunning); it's off again when the page goes.
export const focus = $state({ on: false });

export function useFocus(active: () => boolean) {
	$effect(() => {
		focus.on = active();
		return () => {
			focus.on = false;
		};
	});
}
