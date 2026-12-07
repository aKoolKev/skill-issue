// Lessons from Lichess Practice, shown with Lichess's own study embed (lichess.org/study/embed)
// and credited to their author, with links back. Nothing is copied: the embed loads from Lichess
// when the reader asks for it. Every study and chapter id here was checked against Lichess's API
// (lichess.org/api/study/{id}.pgn).
import type { BlunderType } from './tactics';

export interface Study {
	id: string;
	name: string;
	/** The author's Lichess username (the study's annotator) */
	author: string;
	/** Its first chapter: Lichess's embed opens on a chapter */
	first: string;
}

export interface StudyLink {
	study: Study;
	/** A chapter to open on, if not the first (the study covers more than this idea) */
	chapter?: string;
}

const study = (id: string, first: string, name: string, author = 'arex'): Study => ({
	id,
	first,
	name,
	author
});

export const STUDIES = {
	fork: study('Qj281y1p', 'uAoBhXY8', 'The Fork'),
	pin: study('9ogFv8Ac', 'eHgiqLYc', 'The Pin'),
	skewer: study('tuoBxVE5', 'DXc6bhG2', 'The Skewer'),
	doubleCheck: study('RUQASaZm', '8Chn1bVb', 'Double Check'),
	overloaded: study('o734CNqp', 'TgeQz3DF', 'Overloaded Pieces'),
	zwischenzug: study('ITWY4GN2', 'CSGoTH5f', 'Zwischenzug'),
	mates1: study('fE4k21MW', '9rd7XwOw', 'Checkmate Patterns I'),
	mates3: study('PDkQDt6u', 'ygAaFQNc', 'Checkmate Patterns III'),
	pieceMates: study('BJy6fEDf', 'dW7KIuoY', 'Piece Checkmates I'),
	opposition: study('A4ujYOer', 'eNlmabX1', 'Opposition'),
	keySquares: study('xebrDvFe', 'o3Hq4RZ0', 'Key Squares'),
	zugzwang: study('9cKgYrHb', 'ybYJ9gNa', 'Zugzwang'),
	rookEndgames: study('pqUSUw8Y', 'tAcIEIbG', 'Basic Rook Endgames', 'Lichess')
} satisfies Record<string, Study>;

/** The lesson for each library concept that has one */
export const CONCEPT_STUDIES: Record<string, StudyLink> = {
	fork: { study: STUDIES.fork },
	pin: { study: STUDIES.pin },
	skewer: { study: STUDIES.skewer },
	'double-check': { study: STUDIES.doubleCheck },
	overloading: { study: STUDIES.overloaded },
	zwischenzug: { study: STUDIES.zwischenzug },
	'back-rank-mate': { study: STUDIES.mates1, chapter: '9rd7XwOw' },
	'smothered-mate': { study: STUDIES.mates1, chapter: 'WV2JxGhI' },
	'anastasias-mate': { study: STUDIES.mates1, chapter: '6HQvRyz0' },
	'ladder-mate': { study: STUDIES.pieceMates, chapter: '8K8FdT6P' },
	opposition: { study: STUDIES.opposition },
	'passed-pawn': { study: STUDIES.keySquares },
	zugzwang: { study: STUDIES.zugzwang },
	lucena: { study: STUDIES.rookEndgames, chapter: 'tAcIEIbG' },
	philidor: { study: STUDIES.rookEndgames, chapter: 'CvqYotss' }
};

/** The lesson for each boss that one fits: mates and forks */
export const BOSS_STUDIES: Partial<Record<BlunderType, StudyLink>> = {
	'allowed-mate': { study: STUDIES.mates1 },
	'missed-mate': { study: STUDIES.mates1 },
	'allowed-fork': { study: STUDIES.fork }
};

const path = ({ study, chapter }: StudyLink) => `${study.id}/${chapter ?? study.first}`;

/** Lichess's embed for a lesson, following the page's light or dark mode */
export const embedUrl = (link: StudyLink, dark: boolean) =>
	`https://lichess.org/study/embed/${path(link)}?theme=auto&bg=${dark ? 'dark' : 'light'}`;

/** The lesson on Lichess itself */
export const studyUrl = (link: StudyLink) => `https://lichess.org/study/${path(link)}`;

export const authorUrl = (study: Study) => `https://lichess.org/@/${study.author}`;
