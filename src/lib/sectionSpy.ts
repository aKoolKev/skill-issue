// Which section of a long settings page is "in view", for a section list that highlights it
// (Profile → SectionNav.svelte). The observer reports which sections cross a band near the top
// of the screen; this picks one from that.

/**
 * The section to highlight: the last one (in page order) inside the band, so a new section
 * takes over once its heading comes up into the band, even while the one before still ends
 * there. None in the band keeps the last pick. At the very bottom of the page the
 * last section wins, since a short final section can never reach the band.
 */
export function activeSection(
	ids: readonly string[],
	inBand: ReadonlySet<string>,
	previous: string,
	atBottom = false
): string {
	if (ids.length === 0) return '';
	if (atBottom) return ids[ids.length - 1];
	const last = ids.findLast((id) => inBand.has(id));
	if (last) return last;
	return ids.includes(previous) ? previous : ids[0];
}
