// Little sounds for answers and wins, made in the browser with the Web Audio API (no audio files):
// a rising pair of notes for a right answer (higher as the combo grows), a low buzz for a miss,
// and short arpeggios for a quest, a level up or an achievement. On by default; the switch in Rank
// & rewards turns them off on this device.
import { readLocal, writeLocal } from './storage';

export const sound = $state({ on: true });
let ctx: AudioContext | undefined;

/** Reads the saved setting (the root layout, once in the browser) */
export const loadSound = () => (sound.on = readLocal<boolean>('sound', true));

export function setSound(on: boolean) {
	sound.on = on;
	writeLocal('sound', on);
	if (on) play.right(0);
}

/** One note: a frequency (Hz), when to start (s from now), how long, which wave, how loud */
function note(
	freq: number,
	start: number,
	length: number,
	type: OscillatorType = 'sine',
	volume = 0.12
) {
	if (!ctx) return;
	const osc = ctx.createOscillator();
	const gain = ctx.createGain();
	const t = ctx.currentTime + start;
	osc.type = type;
	osc.frequency.setValueAtTime(freq, t);
	gain.gain.setValueAtTime(0.0001, t);
	gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
	gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
	osc.connect(gain).connect(ctx.destination);
	osc.start(t);
	osc.stop(t + length + 0.02);
}

/** Plays a few notes, if sound is on (and starts the audio, which browsers allow after a tap) */
function tones(notes: [number, number, number, OscillatorType?][]) {
	if (!sound.on || typeof AudioContext === 'undefined') return;
	try {
		ctx ??= new AudioContext();
		if (ctx.state === 'suspended') void ctx.resume();
		for (const [freq, start, length, type] of notes) note(freq, start, length, type);
	} catch {
		// no audio: stay quiet
	}
}

// Notes of a C major scale, up an octave or two, for the jingles
const C5 = 523.25,
	E5 = 659.25,
	G5 = 783.99,
	C6 = 1046.5,
	E6 = 1318.5;

export const play = {
	/** A right answer: two notes, a step higher for each level of combo */
	right: (combo: number) => {
		const lift = 2 ** (Math.min(combo, 8) / 12);
		tones([
			[E5 * lift, 0, 0.12],
			[G5 * lift, 0.08, 0.2]
		]);
	},
	wrong: () =>
		tones([
			[196, 0, 0.25, 'triangle'],
			[174.6, 0.12, 0.3, 'triangle']
		]),
	quest: () =>
		tones([
			[C5, 0, 0.12],
			[E5, 0.09, 0.12],
			[G5, 0.18, 0.25]
		]),
	levelUp: () =>
		tones([
			[C5, 0, 0.14],
			[E5, 0.1, 0.14],
			[G5, 0.2, 0.14],
			[C6, 0.3, 0.4]
		]),
	achievement: () =>
		tones([
			[G5, 0, 0.12],
			[C6, 0.1, 0.12],
			[E6, 0.2, 0.35]
		])
};
