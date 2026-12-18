// Board vision progress (/tools/vision): every answer and every round is kept on this device
// (IndexedDB, VISION_LOG), and these turn them into the Progress section: accuracy and speed per
// square (the heatmap), per file and rank, the squares you mix up, and your scores over time.
import { FILES, RANKS, type VisionMode } from './vision';

export type Side = 'white' | 'black';

/** One answer: the square asked, the square given, and how long it took */
export interface VisionAttempt {
	at: number;
	mode: VisionMode;
	side: Side;
	target: string;
	answer: string;
	ms: number;
}

/** One 30-second round */
export interface VisionRound {
	at: number;
	mode: VisionMode;
	side: Side;
	score: number;
	misses: number;
}

export interface VisionLog {
	attempts: VisionAttempt[];
	rounds: VisionRound[];
}

export const VISION_LOG = 'vision-log';
// Enough for months of practice, small enough to load at once
const MAX_ATTEMPTS = 4000;
const MAX_ROUNDS = 600;

/** The log with a round's answers added, oldest dropped past the caps */
export function addRound(log: VisionLog, round: VisionRound, attempts: VisionAttempt[]): VisionLog {
	return {
		attempts: [...log.attempts, ...attempts].slice(-MAX_ATTEMPTS),
		rounds: [...log.rounds, round].slice(-MAX_ROUNDS)
	};
}

export interface Filter {
	mode: VisionMode | 'all';
	side: Side;
}

const matches = (f: Filter) => (x: { mode: VisionMode; side: Side }) =>
	(f.mode === 'all' || x.mode === f.mode) && x.side === f.side;

export interface Tally {
	tries: number;
	right: number;
	/** Average time to answer, ms (all answers) */
	avgMs: number;
}

function tally(attempts: VisionAttempt[]): Tally {
	const right = attempts.filter((a) => a.answer === a.target).length;
	const ms = attempts.reduce((sum, a) => sum + a.ms, 0);
	return { tries: attempts.length, right, avgMs: attempts.length ? ms / attempts.length : 0 };
}

/** Accuracy 0..1, or null when there's nothing to go on */
export const accuracy = (t: Tally) => (t.tries ? t.right / t.tries : null);

/** Every square's tally, for the heatmap */
export function bySquare(log: VisionLog, f: Filter): Record<string, Tally> {
	const mine = log.attempts.filter(matches(f));
	const out: Record<string, Tally> = {};
	for (const file of FILES) {
		for (const rank of RANKS) {
			const sq = file + rank;
			out[sq] = tally(mine.filter((a) => a.target === sq));
		}
	}
	return out;
}

/** Each file's and each rank's tally: is the h-file a blind spot? */
export function byLine(log: VisionLog, f: Filter) {
	const mine = log.attempts.filter(matches(f));
	return {
		files: [...FILES].map((file) => ({
			label: file,
			...tally(mine.filter((a) => a.target[0] === file))
		})),
		ranks: [...RANKS].map((rank) => ({
			label: rank,
			...tally(mine.filter((a) => a.target[1] === rank))
		}))
	};
}

/** The squares you get wrong most often (at least `min` tries), worst first */
export function weakest(squares: Record<string, Tally>, count = 5, min = 3) {
	return Object.entries(squares)
		.filter(([, t]) => t.tries >= min && t.right < t.tries)
		.map(([square, t]) => ({ square, ...t, accuracy: t.right / t.tries }))
		.sort((a, b) => a.accuracy - b.accuracy || b.tries - a.tries)
		.slice(0, count);
}

/** The mix-ups you make most: asked for one square, gave another */
export function confusions(log: VisionLog, f: Filter, count = 5) {
	const counts: Record<string, number> = {};
	for (const a of log.attempts.filter(matches(f))) {
		if (a.answer === a.target) continue;
		const key = `${a.target}>${a.answer}`;
		counts[key] = (counts[key] ?? 0) + 1;
	}
	return Object.entries(counts)
		.map(([key, times]) => {
			const [target, answer] = key.split('>');
			return { target, answer, times };
		})
		.sort((a, b) => b.times - a.times)
		.slice(0, count);
}

/** The headline numbers */
export function summary(log: VisionLog, f: Filter) {
	const rounds = log.rounds.filter(matches(f));
	const all = tally(log.attempts.filter(matches(f)));
	const seen = Object.values(bySquare(log, f)).filter((t) => t.tries).length;
	return {
		rounds: rounds.length,
		best: rounds.reduce((b, r) => Math.max(b, r.score), 0),
		accuracy: accuracy(all),
		avgMs: all.avgMs,
		answers: all.tries,
		seen
	};
}

/** Scores round by round (the last `count`), for the chart */
export function scoreSeries(log: VisionLog, f: Filter, count = 40) {
	return log.rounds
		.filter(matches(f))
		.slice(-count)
		.map((r, i) => ({ round: i + 1, score: r.score, misses: r.misses, at: new Date(r.at) }));
}

/** Whether a saved value looks like the log */
export function isVisionLog(value: unknown): value is VisionLog {
	const v = value as VisionLog | null;
	return Boolean(v && Array.isArray(v.attempts) && Array.isArray(v.rounds));
}
