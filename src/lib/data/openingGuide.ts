// The Library's Openings & defences section: the openings worth knowing first, each with its
// main moves and the one idea behind it, written for this app. `drill` names the opening drill's
// family ($lib/openings.ts book) to practise it in /tools/openings, where the book has enough
// lines. Checked in openingGuide.test.ts (legal moves, the family exists).

export type GuideGroup = 'white' | 'e4' | 'd4';

export interface GuideOpening {
	id: string;
	name: string;
	group: GuideGroup;
	/** The main moves, SAN, from the start */
	moves: string;
	idea: string;
	/** The opening drill's family for it, when the book has enough lines */
	drill?: string;
}

export const GROUPS: Record<GuideGroup, { label: string; about: string; side: 'white' | 'black' }> =
	{
		white: {
			label: 'Openings for White',
			about: 'How to start the game with the first move.',
			side: 'white'
		},
		e4: {
			label: 'Defences to 1.e4',
			about: 'What Black plays when White opens with the king’s pawn.',
			side: 'black'
		},
		d4: {
			label: 'Defences to 1.d4',
			about: 'What Black plays when White opens with the queen’s pawn.',
			side: 'black'
		}
	};

export const OPENINGS: GuideOpening[] = [
	{
		id: 'italian',
		name: 'Italian Game',
		group: 'white',
		moves: 'e4 e5 Nf3 Nc6 Bc4',
		idea: 'The bishop aims at f7, Black’s weakest square. Castle quickly, then prepare d4 with c3.',
		drill: 'Italian Game'
	},
	{
		id: 'ruy-lopez',
		name: 'Ruy Lopez',
		group: 'white',
		moves: 'e4 e5 Nf3 Nc6 Bb5',
		idea: 'Pressure the knight that guards e5. A slow squeeze: the threat on e5 matters later, not now.',
		drill: 'Ruy Lopez'
	},
	{
		id: 'scotch',
		name: 'Scotch Game',
		group: 'white',
		moves: 'e4 e5 Nf3 Nc6 d4',
		idea: 'Open the centre at once. Your pieces come out fast and the play is easy to understand.',
		drill: 'Scotch Game'
	},
	{
		id: 'vienna',
		name: 'Vienna Game',
		group: 'white',
		moves: 'e4 e5 Nc3',
		idea: 'Guard e4 first, then often f4: a King’s Gambit idea with the knight already out.',
		drill: 'Vienna Game'
	},
	{
		id: 'kings-gambit',
		name: 'King’s Gambit',
		group: 'white',
		moves: 'e4 e5 f4',
		idea: 'Give a pawn to rip open the f-file and take the centre. Sharp, and attacking.',
		drill: "King's Gambit Accepted"
	},
	{
		id: 'queens-gambit',
		name: 'Queen’s Gambit',
		group: 'white',
		moves: 'd4 d5 c4',
		idea: 'Offer the c-pawn to pull Black’s d-pawn away from the centre. If Black takes, you get it back.',
		drill: "Queen's Gambit Declined"
	},
	{
		id: 'london',
		name: 'London System',
		group: 'white',
		moves: 'd4 d5 Bf4 Nf6 e3 e6 Nf3',
		idea: 'The same set-up against almost anything: d4, Bf4, e3, Nf3, c3. Little theory, solid centre.'
	},
	{
		id: 'english',
		name: 'English Opening',
		group: 'white',
		moves: 'c4',
		idea: 'Control d5 from the side, often with g3 and Bg2. Flexible: it can turn into many openings.',
		drill: 'English Opening'
	},
	{
		id: 'sicilian',
		name: 'Sicilian Defence',
		group: 'e4',
		moves: 'e4 c5',
		idea: 'Fight for d4 with a side pawn. Unbalanced on purpose: Black plays to win, not to draw.',
		drill: 'Sicilian Defense'
	},
	{
		id: 'french',
		name: 'French Defence',
		group: 'e4',
		moves: 'e4 e6 d4 d5',
		idea: 'Hit e4 with the d-pawn, backed by e6. Solid, but the c8 bishop is shut in: free it later.',
		drill: 'French Defense'
	},
	{
		id: 'caro-kann',
		name: 'Caro-Kann Defence',
		group: 'e4',
		moves: 'e4 c6 d4 d5',
		idea: 'Like the French, but the light-squared bishop gets out before e6. Very solid.',
		drill: 'Caro-Kann Defense'
	},
	{
		id: 'scandinavian',
		name: 'Scandinavian Defence',
		group: 'e4',
		moves: 'e4 d5 exd5 Qxd5',
		idea: 'Challenge e4 straight away. The queen comes out early, so know where it retreats.',
		drill: 'Scandinavian Defense'
	},
	{
		id: 'petrov',
		name: 'Petrov Defence',
		group: 'e4',
		moves: 'e4 e5 Nf3 Nf6',
		idea: 'Counter-attack e4 instead of guarding e5. Symmetrical and hard to break down.',
		drill: "Petrov's Defense"
	},
	{
		id: 'pirc',
		name: 'Pirc Defence',
		group: 'e4',
		moves: 'e4 d6 d4 Nf6 Nc3 g6',
		idea: 'Let White build a centre, fianchetto the bishop, then strike at it with e5 or c5.',
		drill: 'Pirc Defense'
	},
	{
		id: 'qgd',
		name: 'Queen’s Gambit Declined',
		group: 'd4',
		moves: 'd4 d5 c4 e6',
		idea: 'Keep the pawn on d5 with e6. Classical and sound; the c8 bishop needs a plan.',
		drill: "Queen's Gambit Declined"
	},
	{
		id: 'slav',
		name: 'Slav Defence',
		group: 'd4',
		moves: 'd4 d5 c4 c6',
		idea: 'Hold d5 with the c-pawn so the c8 bishop stays free to come out to f5 or g4.',
		drill: 'Slav Defense'
	},
	{
		id: 'kings-indian',
		name: 'King’s Indian Defence',
		group: 'd4',
		moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6',
		idea: 'Let White take the centre, castle, then attack it with e5 and go for the king.',
		drill: "King's Indian Defense"
	},
	{
		id: 'nimzo-indian',
		name: 'Nimzo-Indian Defence',
		group: 'd4',
		moves: 'd4 Nf6 c4 e6 Nc3 Bb4',
		idea: 'Pin the knight to stop e4. Often give the bishop for it to double White’s pawns.',
		drill: 'Nimzo-Indian Defense'
	},
	{
		id: 'grunfeld',
		name: 'Grünfeld Defence',
		group: 'd4',
		moves: 'd4 Nf6 c4 g6 Nc3 d5',
		idea: 'Swap off White’s centre pawns, then hit what’s left with the g7 bishop and c5.',
		drill: 'Grünfeld Defense'
	},
	{
		id: 'dutch',
		name: 'Dutch Defence',
		group: 'd4',
		moves: 'd4 f5',
		idea: 'Grab e4 with the f-pawn and aim for a kingside attack. Loosens your own king a little.',
		drill: 'Dutch Defense'
	}
];
