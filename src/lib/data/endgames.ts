// The endgame trainer's positions (src/routes/tools/endgames). Each one is checked by
// `npm run library:check`: Stockfish must agree the goal is right (a win is winning, a draw is a
// draw) with the side to move being you.

export type EndgameGoal = 'mate' | 'promote' | 'draw';

export interface Endgame {
	id: string;
	title: string;
	group: 'Mating' | 'Pawn endings' | 'Rook endings' | 'Queen endings';
	/** You play the side to move */
	fen: string;
	goal: EndgameGoal;
	/** One line on what to do */
	task: string;
	/** The idea, shown on request */
	hint: string;
	/** The Library concept that explains it, if there is one */
	concept?: string;
}

export const GOALS: Record<EndgameGoal, string> = {
	mate: 'Checkmate',
	promote: 'Promote, keeping the win',
	draw: 'Hold the draw'
};

/** A draw is held after this many of your moves with the balance still level */
export const HOLD_MOVES = 20;

export const ENDGAMES: Endgame[] = [
	{
		id: 'queen-mate',
		title: 'Queen and king',
		group: 'Mating',
		fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1',
		goal: 'mate',
		task: 'Mate with king and queen.',
		hint: 'Shrink the box: move the queen a knight’s move away from their king to push it to the edge, then bring your king up. Watch for stalemate: always leave them a move until the mate.',
		concept: 'stalemate'
	},
	{
		id: 'two-rooks',
		title: 'The rook roller',
		group: 'Mating',
		fen: '8/8/8/4k3/8/8/8/R3K2R w - - 0 1',
		goal: 'mate',
		task: 'Mate with two rooks, no king needed.',
		hint: 'One rook cuts the king off along a rank, the other checks on the next rank. Swap turns and walk the king to the edge. If the king attacks a rook, move it to the far side.',
		concept: 'ladder-mate'
	},
	{
		id: 'rook-mate',
		title: 'Rook and king',
		group: 'Mating',
		fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1',
		goal: 'mate',
		task: 'Mate with king and rook.',
		hint: 'Cut the king off with the rook, then bring your king to face theirs (opposition). Check only when the kings face each other; otherwise make a waiting rook move.'
	},
	{
		id: 'pawn-sixth',
		title: 'King on the sixth',
		group: 'Pawn endings',
		fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
		goal: 'promote',
		task: 'Queen the pawn and keep the win.',
		hint: 'With your king on the sixth rank in front of the pawn, it’s a win whoever moves. Step the king to the side (d6 or f6) to escort the pawn, not the pawn first.'
	},
	{
		id: 'spare-tempo',
		title: 'The spare tempo',
		group: 'Pawn endings',
		fen: '8/8/4k3/8/4K3/8/4P3/8 w - - 0 1',
		goal: 'promote',
		task: 'Queen the pawn and keep the win.',
		hint: 'The kings face each other and it’s your move, so they have the opposition. A one-square pawn move passes the move back: now their king must give way. Lead with the king, not the pawn.',
		concept: 'opposition'
	},
	{
		id: 'opposition-hold',
		title: 'Hold with the opposition',
		group: 'Pawn endings',
		fen: '4k3/8/8/4K3/4P3/8/8/8 b - - 0 1',
		goal: 'draw',
		task: 'Draw as Black: don’t let the king through.',
		hint: 'Stand in front of the pawn and take the opposition: when their king steps up, face it with one square between. When the pawn reaches the 7th with check, go straight back, not to the side.',
		concept: 'opposition'
	},
	{
		id: 'queen-vs-pawn',
		title: 'Queen against a pawn on the 7th',
		group: 'Queen endings',
		fen: '8/8/8/8/8/2Q5/3pk3/7K w - - 0 1',
		goal: 'mate',
		task: 'Stop the pawn, win it, and mate.',
		hint: 'Check, or pin the pawn, until their king has to stand in front of it on d1. That gives your king a free move to come closer. Repeat until you can take the pawn.'
	},
	{
		id: 'lucena',
		title: 'Lucena: build a bridge',
		group: 'Rook endings',
		fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1',
		goal: 'promote',
		task: 'Queen the pawn and keep the win.',
		hint: 'Check their king away first (Rd1+). Then put your rook on the 4th rank (Rd4): when your king comes out and their rook checks from behind, the rook blocks the checks. That’s the bridge.',
		concept: 'lucena'
	},
	{
		id: 'philidor',
		title: 'Philidor: the third-rank defence',
		group: 'Rook endings',
		fen: '4k3/R7/1r6/4K3/4P3/8/8/8 b - - 0 1',
		goal: 'draw',
		task: 'Draw as Black: keep their king out.',
		hint: 'Keep your rook on your third rank (the 6th) so their king can’t come forward. Once the pawn steps up to it, the king has no shelter: drop the rook to the back and check from behind.',
		concept: 'philidor'
	}
];
