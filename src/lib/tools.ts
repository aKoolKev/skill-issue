// The tools anyone can open (no account): the Tools page lists them, and the server uses the same
// words for search descriptions and link previews ($lib/seo.ts). Icons are picked in the page.
export const TOOLS = [
	{
		path: '/notebook',
		title: 'Notebook',
		text: 'Set up any position by hand, play a line from it and write a note on every move. Then play it through like a lesson, or get quizzed: find your moves while the other side answers from your notes.'
	},
	{
		path: '/tools/threats',
		title: 'Threat spotter',
		text: 'You just played a move that loses something: find how your opponent punishes it before they do. Real positions from Lichess puzzles, so the check “what does my move allow?” becomes a habit.'
	},
	{
		path: '/tools/woodpecker',
		title: 'Woodpecker',
		text: 'One set of puzzles, solved again and again, each round in about half the time. By the third pass you stop working tactics out and start seeing them. Your times and clean solves for every cycle.'
	},
	{
		path: '/tools/calculate',
		title: 'Calculation drill',
		text: 'A forcing line three or more moves deep. The pieces stay put: work it out in your head, type the whole line, then check it move by move. Builds the habit of calculating before you touch a piece.'
	},
	{
		path: '/tools/guess',
		title: 'Guess the move',
		text: 'Play through a real master game from one side and guess each move before it’s shown. Stockfish gives part marks when yours is as good. Trains quiet moves and plans, the part of chess puzzles skip.'
	},
	{
		path: '/tools/endgames',
		title: 'Endgame trainer',
		text: 'Mate with a queen or a rook, win king and pawn endings with the opposition, build the Lucena bridge, hold the Philidor. Against Stockfish at full strength, with the idea behind each one.'
	},
	{
		path: '/tools/openings',
		title: 'Opening drill',
		text: 'Play your side of any opening while the other side answers from the book, a different line each time. Leave the book and you see its moves and try again, until the theory runs out.'
	},
	{
		path: '/tools/vision',
		title: 'Board vision',
		text: 'Find or name squares against the clock, from White’s side or Black’s, with no letters or numbers on the board. Seeing “Nf3” on the board without thinking speeds up every calculation.'
	},
	{
		path: '/tools/board',
		title: 'Board and notation',
		text: 'Move the pieces for both sides or play Stockfish, from the start or any position. The moves, the PGN and the FEN update as you play, ready to copy into chess.com, Lichess or anywhere else.'
	},
	{
		path: '/tools/clock',
		title: 'Chess clock',
		text: 'A two-sided clock for games over the board, with the usual time controls or your own. The far half turns upside down so your opponent can read it, and the screen stays on while it runs.'
	}
] as const;

export type ToolPath = (typeof TOOLS)[number]['path'];
