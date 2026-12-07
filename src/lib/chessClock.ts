// A two-player chess clock (src/routes/tools/clock), as plain functions on a state value so the
// page stays simple and the timing is tested. Times are in ms; `now` is performance.now().
// Side 0 is the bottom (or left) half, side 1 the top (or right).

export type Side = 0 | 1;

export interface ClockState {
	/** Time left on each clock when its current turn started (or when paused) */
	left: [number, number];
	/** Whose clock is running; null before the first tap and while paused */
	active: Side | null;
	/** Whose turn it is while paused, so Resume picks up the right clock */
	paused: Side | null;
	/** When the active clock last started, by `now` */
	since: number;
	increment: number;
	/** Moves (taps) each side has made */
	moves: [number, number];
	/** The side whose time ran out */
	flagged: Side | null;
}

export const newClock = (minutes: number, incrementSeconds: number): ClockState => ({
	left: [minutes * 60_000, minutes * 60_000],
	active: null,
	paused: null,
	since: 0,
	increment: incrementSeconds * 1000,
	moves: [0, 0],
	flagged: null
});

const other = (side: Side): Side => (side === 0 ? 1 : 0);

/** Time left on a side's clock right now */
export function remaining(state: ClockState, side: Side, now: number): number {
	const left = state.left[side];
	if (state.active !== side) return left;
	return Math.max(0, left - (now - state.since));
}

/** The state after time passes: flags the running clock if it reached zero */
export function tick(state: ClockState, now: number): ClockState {
	if (state.active === null || state.flagged !== null) return state;
	if (remaining(state, state.active, now) > 0) return state;
	const left: [number, number] = [...state.left];
	left[state.active] = 0;
	return { ...state, left, flagged: state.active, active: null };
}

/**
 * A tap on `side`'s half. The first tap of a game starts the opponent's clock (as on a real
 * clock, Black presses to start White's). After that, only the side whose clock is running can
 * end its turn: its time is banked, the increment added, and the other clock starts.
 */
export function press(state: ClockState, side: Side, now: number): ClockState {
	const ticked = tick(state, now);
	if (ticked.flagged !== null || ticked.paused !== null) return ticked;
	if (ticked.active === null) {
		const started = ticked.moves[0] + ticked.moves[1] > 0 || ticked.left.some((l) => l === 0);
		if (started) return ticked;
		return { ...ticked, active: other(side), since: now };
	}
	if (ticked.active !== side) return ticked;
	const left: [number, number] = [...ticked.left];
	left[side] = remaining(ticked, side, now) + ticked.increment;
	const moves: [number, number] = [...ticked.moves];
	moves[side] += 1;
	return { ...ticked, left, moves, active: other(side), since: now };
}

export function pause(state: ClockState, now: number): ClockState {
	const ticked = tick(state, now);
	if (ticked.active === null) return ticked;
	const left: [number, number] = [...ticked.left];
	left[ticked.active] = remaining(ticked, ticked.active, now);
	return { ...ticked, left, paused: ticked.active, active: null };
}

export function resume(state: ClockState, now: number): ClockState {
	if (state.paused === null) return state;
	return { ...state, active: state.paused, paused: null, since: now };
}

/** "5:00", "1:02:03", or with tenths under 20 seconds: "9.4" */
export function formatClock(ms: number): string {
	if (ms < 20_000) return (Math.floor(ms / 100) / 10).toFixed(1);
	const total = Math.ceil(ms / 1000);
	const h = Math.floor(total / 3600);
	const m = Math.floor((total % 3600) / 60);
	const s = String(total % 60).padStart(2, '0');
	return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}
