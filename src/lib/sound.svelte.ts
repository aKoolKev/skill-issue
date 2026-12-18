// Little sounds for answers and wins, made in the browser with the Web Audio API (no audio files):
// a rising pair of notes for a right answer (higher as the combo grows), a low buzz for a miss,
// short arpeggios for a quest, a level up or an achievement, and a wooden knock as a piece lands
// (a heavier double knock for a capture). On by default; the switch in Rank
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
	if (!audio()) return;
	for (const [freq, start, length, type] of notes) note(freq, start, length, type);
}

/** Starts the audio if sound is on (browsers allow it after a tap); undefined when it can't */
function audio() {
	if (!sound.on || typeof AudioContext === 'undefined') return undefined;
	try {
		ctx ??= new AudioContext();
		if (ctx.state === 'suspended') void ctx.resume();
		return ctx;
	} catch {
		return undefined;
	}
}

let noise: AudioBuffer | undefined;

/**
 * A piece set down on a wooden board: a burst of noise through a band-pass filter (the click of
 * wood on wood) over a short low thump (the board). `at` is when, in seconds from now.
 */
function knock(ac: AudioContext, at: number, volume: number) {
	const t = ac.currentTime + at;
	if (!noise) {
		noise = ac.createBuffer(1, Math.ceil(ac.sampleRate * 0.05), ac.sampleRate);
		const data = noise.getChannelData(0);
		for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
	}
	const click = ac.createBufferSource();
	click.buffer = noise;
	const band = ac.createBiquadFilter();
	band.type = 'bandpass';
	band.frequency.value = 1500;
	band.Q.value = 1.4;
	const clickGain = ac.createGain();
	clickGain.gain.setValueAtTime(volume, t);
	clickGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
	click.connect(band).connect(clickGain).connect(ac.destination);
	click.start(t);

	const thump = ac.createOscillator();
	thump.type = 'sine';
	thump.frequency.setValueAtTime(190, t);
	thump.frequency.exponentialRampToValueAtTime(90, t + 0.07);
	const thumpGain = ac.createGain();
	thumpGain.gain.setValueAtTime(volume * 0.9, t);
	thumpGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
	thump.connect(thumpGain).connect(ac.destination);
	thump.start(t);
	thump.stop(t + 0.1);
}

// Notes of a C major scale, up an octave or two, for the jingles
const C5 = 523.25,
	E5 = 659.25,
	G5 = 783.99,
	C6 = 1046.5,
	E6 = 1318.5;

export const play = {
	/** A piece lands: one knock, two for a capture */
	move: (capture = false) => {
		const ac = audio();
		if (!ac) return;
		knock(ac, 0, capture ? 0.5 : 0.35);
		if (capture) knock(ac, 0.045, 0.3);
	},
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
