// The searched player, shared by every page under /u/[username]: their games, openings,
// blunder cards and flashcard progress. Lives in a module so switching pages doesn't refetch.
import {
	getArchives,
	getMonth,
	getProfile,
	getRatings,
	PlayerNotFound,
	type Profile,
	type Ratings
} from './chesscom';
import { toGame, type Color, type Game } from './games';
import * as lichess from './lichess';
import { parsePlayer, type Source } from './source';
import { classifyAll, families, loadBook, type Book } from './openings';
import { Engine } from './engine';
import { engineCount, findBlunders, type Card } from './analysis';
import { grade, type Progress } from './review';
import { load, readLocal, save, writeLocal } from './storage';
import {
	mergeBlunders,
	mergeProgress,
	mergeSince,
	mergeStreak,
	mergeNotes,
	mergeXp,
	NOTE_MAX,
	type Notes,
	type SavedBlunders
} from './merge';
import { cardPoints, levelOf, NEW_RUN, POINTS, scoreAnswer, type Run } from './xp';
import { fetchSynced, pushSynced, type Kind, type Synced } from './sync';
import {
	countByTimeControl,
	inTimeControl,
	isTimeControl,
	mostPlayed,
	type TimeControl
} from './timeControl';
import { currentStreak, dayKey, extendStreak, lineKey, linesToDrill, type Streak } from './daily';
import {
	started,
	CLEAR_XP,
	makeQuests,
	mergeQuests,
	QUEST_XP,
	questLabel,
	track,
	type QuestDay,
	type QuestEvent
} from './quests';
import { bosses, currentBoss } from './bosses';
import { blunderType } from './tactics';
import { toaster } from './toaster';
import { mergeTrophies, newlyEarned, NO_TROPHIES, type Stats, type Trophies } from './achievements';
import { play } from './sound.svelte';
import { buzz } from './haptics';
import { mergeRematches, type RematchResult } from './rematch';

/** How far back to look, and the most games to keep */
const MONTHS = 6;
const MAX_GAMES = 400;
/** The current month's archive changes as games are played, so it's refetched after this long */
const FRESH_MS = 15 * 60_000;
/** New losses checked by themselves each time a player is opened; older games stay manual */
const AUTO_CHECK = 10;

interface SavedMonth {
	fetchedAt: number;
	games: Game[];
}

/** "March 2026" from an archive URL ending in /2026/03 */
function monthLabel(archiveUrl: string) {
	const [year, month] = archiveUrl.split('/').slice(-2).map(Number);
	return new Date(year, month - 1).toLocaleDateString(undefined, {
		month: 'long',
		year: 'numeric'
	});
}

function isCurrentMonth(archiveUrl: string) {
	const now = new Date();
	const current = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}`;
	return archiveUrl.endsWith(current);
}

const byNewest = (a: { endTime: number }, b: { endTime: number }) => b.endTime - a.endTime;

/** Whether saved games were fetched after clock times and endings were kept */
const hasClocks = (games: Game[]) =>
	games.every((game) => game.clock !== undefined && game.ending !== undefined);

class Player {
	/** Lowercase username */
	username = $state('');
	/** Where the games come from (parsed from the username key: "name@lichess" is Lichess) */
	source = $state<Source>('chesscom');
	profile = $state<Profile | null>(null);
	ratings = $state<Ratings>({});
	/** Every game loaded, whatever the time control */
	allGames = $state.raw<Game[]>([]);
	/** The time control picked on this device, or null for the one they play most */
	picked = $state<TimeControl | null>(null);
	/** Games per time control, for the picker */
	timeControlCounts = $derived(countByTimeControl(this.allGames));
	/** What every page shows: the pick, unless they have no games of it (then the most played) */
	timeControl = $derived<TimeControl>(
		this.picked === 'all' || (this.picked && this.timeControlCounts[this.picked])
			? this.picked
			: mostPlayed(this.allGames)
	);
	/** The games of the picked time control: what every page shows */
	games = $derived(inTimeControl(this.allGames, this.timeControl));
	status = $state<'idle' | 'loading' | 'ready' | 'missing' | 'error'>('idle');
	loadingLabel = $state('');
	error = $state('');

	book = $state.raw<Book | null>(null);
	/** Games named by opening, then grouped into families (most played first) */
	classified = $derived(this.book ? classifyAll(this.book, this.games) : []);
	openings = $derived(families(this.classified));

	/** Every blunder card found, whatever the time control */
	allCards = $state.raw<Card[]>([]);
	/** The cards of the picked time control: lists, reviews and the daily session */
	cards = $derived(inTimeControl(this.allCards, this.timeControl));
	analyzed = $state.raw<Record<string, number>>({});
	progress = $state.raw<Progress>({});
	/** Practice progress for opening lines, keyed by lineKey(color, id) */
	linesProgress = $state.raw<Progress>({});
	/** Days in a row with a finished daily session */
	streak = $state.raw<Streak | undefined>(undefined);
	/** Total XP for this player, and the current session's run (combo, XP earned) */
	xp = $state(0);
	run = $state<Run>(NEW_RUN);
	/** A level just reached by answering (not by loading a saved total), for the celebration */
	levelUp = $state<{ from: number; to: number } | null>(null);
	/** Today's quests ($lib/quests.ts): made the first time they're needed each day */
	quests = $state.raw<QuestDay | undefined>(undefined);
	/** Running totals for achievements, and the badges earned ($lib/achievements.ts) */
	trophies = $state.raw<Trophies>(NO_TROPHIES);
	/** Rematch Past You results, newest first ($lib/rematch.ts) */
	rematches = $state.raw<RematchResult[]>([]);
	/** Your own notes on blunder cards, by card id ($lib/merge.ts) */
	notes = $state.raw<Notes>({});
	/** The blunder search in progress, if any */
	job = $state<{ total: number; done: number } | null>(null);
	/**
	 * What didn't load even after retries: chess.com month archive URLs, or 'lichess' for a
	 * Lichess top-up. The games that did load are shown, with a notice and a Retry button.
	 */
	missing = $state<string[]>([]);
	/** What the last background check found, for a short note; null when there's nothing to say */
	autoChecked = $state<{ games: number; cards: number } | null>(null);
	/** The newest month's archive URL, refetched when stale */
	private latestArchive = '';
	/** Games that ended after this (the first visit on this device) are new: checked by themselves */
	private since = 0;
	private abort: AbortController | null = null;
	/** Signed in: saves also go to the account, and opening a player merges the account's copy */
	private signedIn = false;

	/** Set by the player layout from the session; signing in mid-visit merges in the account */
	setSignedIn(signedIn: boolean) {
		const justSignedIn = signedIn && !this.signedIn;
		this.signedIn = signedIn;
		if (justSignedIn && this.status === 'ready') this.syncWithAccount(this.username);
	}

	/** Saves one kind of data in this browser and, when signed in, to the account */
	private persist<K extends Kind>(kind: K, data: Synced[K], key = this.username) {
		save(`${kind}:${key}`, data);
		if (this.signedIn) pushSynced(key, kind, data);
	}

	/**
	 * Merges the account's copy of this player with what's loaded (see $lib/merge.ts), keeps the
	 * result here and in this browser, and sends back whatever the account didn't have.
	 */
	private async syncWithAccount(key: string) {
		const remote = await fetchSynced(key);
		if (!remote || this.username !== key) return;
		const blunders = mergeBlunders(
			{ cards: this.allCards, analyzed: this.analyzed },
			remote.blunders
		);
		const merged: Partial<Synced> = {
			blunders,
			progress: mergeProgress(this.progress, remote.progress),
			lines: mergeProgress(this.linesProgress, remote.lines),
			streak: mergeStreak(this.streak, remote.streak),
			since: mergeSince(this.since, remote.since),
			xp: mergeXp(this.xp, remote.xp),
			quests: mergeQuests(this.quests, remote.quests),
			trophies: mergeTrophies(this.trophies, remote.trophies),
			rematches: mergeRematches(this.rematches, remote.rematches),
			notes: mergeNotes(this.notes, remote.notes)
		};
		this.allCards = blunders?.cards ?? [];
		this.analyzed = blunders?.analyzed ?? {};
		this.progress = merged.progress ?? {};
		this.linesProgress = merged.lines ?? {};
		this.streak = merged.streak;
		this.since = merged.since ?? 0;
		this.xp = merged.xp ?? 0;
		this.quests = merged.quests;
		this.trophies = merged.trophies ?? NO_TROPHIES;
		this.rematches = merged.rematches ?? [];
		this.notes = merged.notes ?? {};
		for (const kind of Object.keys(merged) as Kind[]) {
			const value = merged[kind];
			if (value === undefined) continue;
			save(`${kind}:${key}`, value);
			if (JSON.stringify(value) !== JSON.stringify(remote[kind])) pushSynced(key, kind, value);
		}
	}

	/** Loads a player (no-op if they're already loaded or loading) */
	async open(name: string) {
		const key = name.toLowerCase();
		if (this.username === key && this.status === 'ready') return this.refresh();
		if (this.username === key && this.status !== 'error') return;
		this.stopAnalysis();
		this.username = key;
		this.profile = null;
		this.ratings = {};
		this.allGames = [];
		this.allCards = [];
		const saved = readLocal<unknown>(`time-control:${key}`, null);
		this.picked = isTimeControl(saved) ? saved : null;
		this.analyzed = {};
		this.progress = {};
		this.linesProgress = {};
		this.streak = undefined;
		this.autoChecked = null;
		this.missing = [];
		this.xp = 0;
		this.run = NEW_RUN;
		this.levelUp = null;
		this.quests = undefined;
		this.trophies = NO_TROPHIES;
		this.rematches = [];
		this.notes = {};
		this.error = '';
		this.status = 'loading';
		loadBook().then((book) => (this.book = book));

		const stillCurrent = () => this.username === key;
		try {
			this.loadingLabel = 'Finding player…';
			const { source, username: name } = parsePlayer(key);
			this.source = source;
			// Lichess sends the profile and ratings together; chess.com needs two requests
			const user =
				source === 'lichess'
					? await lichess.getUser(name)
					: { profile: await getProfile(name), ratings: null };
			if (!stillCurrent()) return;
			this.profile = user.profile;

			const [
				blunders,
				progress,
				linesProgress,
				streak,
				ratings,
				since,
				xp,
				quests,
				trophies,
				rematches,
				notes
			] = await Promise.all([
				load<SavedBlunders>(`blunders:${key}`),
				load<Progress>(`progress:${key}`),
				load<Progress>(`lines:${key}`),
				load<Streak>(`streak:${key}`),
				user.ratings ?? getRatings(name).catch(() => ({})),
				load<number>(`since:${key}`),
				load<number>(`xp:${key}`),
				load<QuestDay>(`quests:${key}`),
				load<Trophies>(`trophies:${key}`),
				load<RematchResult[]>(`rematches:${key}`),
				load<Notes>(`notes:${key}`)
			]);
			if (!stillCurrent()) return;
			this.allCards = blunders?.cards ?? [];
			this.analyzed = blunders?.analyzed ?? {};
			this.progress = progress ?? {};
			this.linesProgress = linesProgress ?? {};
			this.streak = streak;
			this.ratings = ratings;
			this.since = since ?? 0;
			this.xp = xp ?? 0;
			this.quests = quests;
			this.trophies = trophies ?? NO_TROPHIES;
			this.rematches = rematches ?? [];
			this.notes = notes ?? {};
			if (this.signedIn) await this.syncWithAccount(key);
			if (!stillCurrent()) return;

			if (source === 'lichess') {
				this.loadingLabel = 'Loading games…';
				this.allGames = await this.lichessGames(key, name, (count) => {
					if (stillCurrent()) this.loadingLabel = `Loading games… ${count}`;
				});
			} else {
				// Newest months first, one request at a time (chess.com asks for no parallel calls)
				const archives = (await getArchives(name)).slice(-MONTHS).reverse();
				this.latestArchive = archives[0] ?? '';
				const games: Game[] = [];
				const missing: string[] = [];
				for (const url of archives) {
					if (!stillCurrent()) return;
					this.loadingLabel = `Loading ${monthLabel(url)}…`;
					try {
						games.push(...(await this.month(url, key, name)));
					} catch {
						missing.push(url); // still busy after retries: keep going with the rest
					}
					this.allGames = [...games].sort(byNewest).slice(0, MAX_GAMES);
					if (games.length >= MAX_GAMES) break;
				}
				this.missing = missing;
			}
			if (!stillCurrent()) return;
			this.status = 'ready';
			await this.checkNew(key);
		} catch (error) {
			if (!stillCurrent()) return;
			if (error instanceof PlayerNotFound) this.status = 'missing';
			else {
				this.status = 'error';
				this.error = error instanceof Error ? error.message : 'Something went wrong';
			}
		}
	}

	/** Back on a player already loaded: picks up games played since, then checks the new ones */
	private async refresh() {
		const key = this.username;
		const { source, username: name } = parsePlayer(key);
		if ((source === 'chesscom' && !this.latestArchive) || this.job) return;
		try {
			const fresh =
				source === 'lichess'
					? await this.lichessGames(key, name)
					: await this.month(this.latestArchive, key, name);
			if (this.username !== key) return;
			const known = new Set(this.allGames.map((game) => game.id));
			const added = fresh.filter((game) => !known.has(game.id));
			if (added.length) this.allGames = [...added, ...this.allGames].sort(byNewest);
		} catch {
			return; // the site is busy: what's loaded is still good
		}
		await this.checkNew(key);
	}

	/** Tries again to load what didn't load the first time (the notice's Retry button) */
	async retryMissing() {
		const key = this.username;
		const { source, username: name } = parsePlayer(key);
		const urls = this.missing;
		this.missing = [];
		const added: Game[] = [];
		const still: string[] = [];
		for (const url of urls) {
			try {
				added.push(
					...(source === 'lichess'
						? await this.lichessGames(key, name)
						: await this.month(url, key, name))
				);
			} catch {
				still.push(url);
			}
			if (this.username !== key) return;
		}
		const known = new Set(this.allGames.map((game) => game.id));
		this.allGames = [...this.allGames, ...added.filter((game) => !known.has(game.id))]
			.sort(byNewest)
			.slice(0, MAX_GAMES);
		this.missing = [...still, ...this.missing];
	}

	/** The months (or site) that didn't load, for the notice: "March 2026 and April 2026" */
	get missingLabel() {
		if (this.missing.includes('lichess')) return 'the newest games from Lichess';
		const months = this.missing.map(monthLabel);
		return months.length > 1
			? `${months.slice(0, -1).join(', ')} and ${months.at(-1)} from chess.com`
			: `${months[0]} from chess.com`;
	}

	/**
	 * Checks losses played since the first visit on this device, a few at a time, so they're cards
	 * by the next daily session. The first visit only marks the time: older games stay manual.
	 */
	private async checkNew(key: string) {
		if (!this.since) {
			this.since = this.allGames[0]?.endTime ?? Date.now();
			this.persist('since', this.since, key);
			return;
		}
		const fresh = this.games
			.filter(
				(game) => game.endTime > this.since && game.result === 'loss' && !(game.id in this.analyzed)
			)
			.slice(0, AUTO_CHECK);
		if (!fresh.length || this.job) return;
		const before = this.allCards.length;
		const done = await this.analyze(fresh);
		if (this.username !== key || !done) return;
		this.autoChecked = { games: done, cards: this.allCards.length - before };
	}

	/**
	 * A Lichess player's last few months of games. Lichess exports them in one list, so the saved
	 * copy is topped up with games since its newest once it's older than FRESH_MS.
	 */
	private async lichessGames(
		key: string,
		name: string,
		onProgress?: (count: number) => void
	): Promise<Game[]> {
		const cacheKey = `lichess:${key}`;
		// Saved before clocks were kept: fetch it all again, once
		const found = await load<SavedMonth>(cacheKey);
		const saved = found && hasClocks(found.games) ? found : undefined;
		if (saved && Date.now() - saved.fetchedAt < FRESH_MS) return saved.games;
		const oldest = Date.now() - MONTHS * 31 * 24 * 60 * 60_000;
		const since = saved?.games[0] ? saved.games[0].endTime + 1 : oldest;
		let fresh: Game[];
		try {
			fresh = await lichess.getGames(name, since, MAX_GAMES, onProgress);
		} catch (error) {
			// Lichess busy after retries: the games saved earlier are better than nothing
			if (!saved || error instanceof PlayerNotFound) throw error;
			if (this.username === key) this.missing = ['lichess'];
			return saved.games;
		}
		if (this.username === key) this.missing = this.missing.filter((m) => m !== 'lichess');
		const known = new Set(fresh.map((game) => game.id));
		const games = [...fresh, ...(saved?.games ?? []).filter((game) => !known.has(game.id))]
			.filter((game) => game.endTime >= oldest)
			.sort(byNewest)
			.slice(0, MAX_GAMES);
		await save(cacheKey, { fetchedAt: Date.now(), games } satisfies SavedMonth);
		return games;
	}

	/** One month of games, from the saved copy when it's still good */
	private async month(url: string, key: string, name: string): Promise<Game[]> {
		const cacheKey = `month:${key}:${url}`;
		const saved = await load<SavedMonth>(cacheKey);
		const fresh = saved && hasClocks(saved.games);
		if (fresh && (!isCurrentMonth(url) || Date.now() - saved.fetchedAt < FRESH_MS)) {
			return saved.games;
		}
		const games = (await getMonth(url))
			.map((raw) => toGame(raw, name))
			.filter((game): game is Game => game !== null);
		await save(cacheKey, { fetchedAt: Date.now(), games } satisfies SavedMonth);
		return games;
	}

	/**
	 * Runs the engine over these games (skipping ones already done), saving cards as it goes.
	 * Returns how many games it finished.
	 */
	async analyze(games: Game[]) {
		if (this.job) return 0;
		const queue = games.filter((game) => !(game.id in this.analyzed));
		if (!queue.length) return 0;

		const key = this.username;
		const abort = new AbortController();
		this.abort = abort;
		this.job = { total: queue.length, done: 0 };
		const engines = Array.from(
			{ length: Math.min(engineCount(), queue.length) },
			() => new Engine()
		);

		// Each engine takes the next game off the queue until it's empty
		let next = 0;
		let finished = 0;
		const work = async (engine: Engine) => {
			while (!abort.signal.aborted && next < queue.length) {
				const game = queue[next++];
				const found = await findBlunders(engine, game, abort.signal);
				if (!found || this.username !== key) return;
				this.allCards = [...this.allCards, ...found].sort(
					(a, b) => byNewest(a, b) || a.ply - b.ply
				);
				this.analyzed = { ...this.analyzed, [game.id]: found.length };
				finished += 1;
				if (this.job) this.job = { ...this.job, done: this.job.done + 1 };
				this.persist('blunders', { cards: this.allCards, analyzed: this.analyzed }, key);
			}
		};

		try {
			await Promise.all(engines.map(work));
		} finally {
			for (const engine of engines) engine.terminate();
			if (this.abort === abort) {
				this.abort = null;
				this.job = null;
			}
		}
		return finished;
	}

	/** Picks the time control every page shows, remembered on this device */
	pickTimeControl(tc: TimeControl) {
		this.picked = tc;
		writeLocal(`time-control:${this.username}`, tc);
	}

	/** Stops after the positions being evaluated right now */
	stopAnalysis() {
		this.abort?.abort();
		this.abort = null;
		this.job = null;
	}

	/** Starts a new session's run: combo and XP earned back to 0 */
	startRun() {
		this.run = NEW_RUN;
	}

	/** Adds an answer to the run and its XP to the total */
	private score(right: boolean, points: number) {
		this.run = scoreAnswer(this.run, right, points);
		if (right) play.right(this.run.combo);
		else play.wrong();
		buzz(right ? 'right' : 'wrong');
		if (this.run.last) this.gain(this.run.last);
	}

	/** Adds XP to the total and saves it; crossing into a new level queues the celebration */
	private gain(points: number) {
		const from = levelOf(this.xp).level;
		this.xp += points;
		this.persist('xp', this.xp);
		const to = levelOf(this.xp).level;
		if (to > from) this.levelUp = { from: this.levelUp?.from ?? from, to };
	}

	/** Bonus XP for a win (a boss round), on top of the answers: added to the run and the total */
	bonus(points: number) {
		this.run = { ...this.run, xp: this.run.xp + points };
		this.gain(points);
	}

	/** Today's quests, made now if there are none for today yet (once the games have loaded) */
	ensureQuests() {
		if (this.status !== 'ready') return this.quests;
		const today = this.quests?.day === dayKey(new Date());
		// Made before there were any cards (a new player), and not started: pick again now there are
		const stale = today && this.quests?.basic && this.cards.length > 0 && !started(this.quests);
		if (today && !stale) return this.quests;
		this.quests = makeQuests(
			{
				boss: currentBoss(bosses(this.cards, this.progress))?.type ?? null,
				hasCards: this.cards.length > 0,
				hasLines: linesToDrill(this.openings, this.linesProgress).length > 0
			},
			this.username
		);
		this.persist('quests', this.quests);
		return this.quests;
	}

	/** What one answer earned (quests, achievements), shown together in one short toast so they
	 *  don't stack over the board: the first title, every line */
	private wins: { title: string; text: string }[] = [];
	private celebrate(title: string, text: string) {
		if (!this.wins.length)
			queueMicrotask(() => {
				// The biggest news leads: a full quest clear, then achievements, then a quest
				const rank = (w: { title: string }) =>
					w.title.startsWith('All') ? 0 : w.title.startsWith('Achievement') ? 1 : 2;
				const wins = this.wins.sort((a, b) => rank(a) - rank(b));
				this.wins = [];
				toaster.success({
					title: wins.length > 1 ? `${wins[0].title} +${wins.length - 1} more` : wins[0].title,
					description: wins
						.map((w) => (wins.length > 1 ? `${w.title} ${w.text}` : w.text))
						.join(' · '),
					duration: 3000
				});
			});
		this.wins.push({ title, text });
	}

	/** Everything achievements look at: the saved totals plus what the store already knows */
	achievementProgress() {
		const all = bosses(this.allCards, this.progress);
		return {
			...NO_TROPHIES.stats,
			...this.trophies.stats,
			level: levelOf(this.xp).level,
			streak: currentStreak(this.streak),
			cardsLearned: all.reduce((sum, boss) => sum + boss.learned, 0),
			bossesDefeated: all.filter((boss) => boss.defeated).length,
			bossesTotal: all.length
		};
	}

	/** Adds to the achievement totals, then awards any achievement reached (a toast and a chime) */
	private record(change: Partial<Stats> = {}) {
		const stats = { ...NO_TROPHIES.stats, ...this.trophies.stats };
		for (const [key, value] of Object.entries(change) as [keyof Stats, number][]) {
			stats[key] = key === 'bestCombo' ? Math.max(stats[key], value) : stats[key] + value;
		}
		this.trophies = { stats, earned: this.trophies.earned };
		const earned = newlyEarned(this.achievementProgress(), this.trophies.earned);
		if (earned.length) {
			const now = Date.now();
			this.trophies = {
				stats,
				earned: { ...this.trophies.earned, ...Object.fromEntries(earned.map((a) => [a.id, now])) }
			};
			play.achievement();
			buzz('win');
			this.celebrate(
				earned.length > 1 ? 'Achievements unlocked' : 'Achievement unlocked',
				earned.map((a) => `${a.title}: ${a.about}`).join(' · ')
			);
		}
		this.persist('trophies', this.trophies);
	}

	/** Counts something toward today's quests; each one finished pays XP, and so do all three */
	quest(event: QuestEvent) {
		if (event.kind === 'fight') this.record({ fightsWon: 1 });
		const day = this.ensureQuests();
		if (!day) return;
		const { day: next, finished, clear } = track(day, event);
		if (next === day || JSON.stringify(next) === JSON.stringify(day)) return;
		this.quests = next;
		this.persist('quests', next);
		// One short toast for whatever this answer finished, so they don't stack over the board
		if (!finished.length) return;
		const xp = finished.length * QUEST_XP + (clear ? CLEAR_XP : 0);
		this.gain(xp);
		play.quest();
		buzz('win');
		if (clear) this.record({ questClears: 1 });
		this.celebrate(
			clear ? 'All quests done!' : finished.length > 1 ? 'Quests complete' : 'Quest complete',
			`${finished.map(questLabel).join(' · ')} · +${xp} XP`
		);
	}

	/** Saves a rematch's result; beating Past You pays bonus XP */
	recordRematch(result: RematchResult) {
		this.rematches = mergeRematches([result], this.rematches) ?? [result];
		this.persist('rematches', this.rematches);
		if (result.won) {
			this.bonus(POINTS.rematch);
			play.levelUp();
			buzz('win');
		}
	}

	/** The note on a card, if there's one */
	noteFor(cardId: string) {
		return this.notes[cardId]?.text || '';
	}

	/** Saves (or, with empty text, deletes) your note on a blunder card */
	saveNote(cardId: string, text: string) {
		const trimmed = text.trim().slice(0, NOTE_MAX);
		if (trimmed === this.noteFor(cardId)) return;
		this.notes = { ...this.notes, [cardId]: { text: trimmed, at: Date.now() } };
		this.persist('notes', this.notes);
	}

	/** Records a flashcard answer */
	answer(card: Card, right: boolean) {
		this.score(right, cardPoints(this.progress[card.id], right));
		if (right) {
			this.quest({ kind: 'right', type: blunderType(card) });
			this.quest({ kind: 'combo', combo: this.run.combo });
		}
		this.progress = { ...this.progress, [card.id]: grade(this.progress[card.id], right) };
		this.persist('progress', this.progress);
		this.record(right ? { cardsRight: 1, bestCombo: this.run.combo } : {});
	}

	/** Records a practice run of an opening line: right means no mistakes */
	answerLine(color: Color, lineId: number, right: boolean) {
		const key = lineKey(color, lineId);
		this.score(right, POINTS.line);
		if (right) {
			this.quest({ kind: 'line' });
			this.quest({ kind: 'combo', combo: this.run.combo });
		}
		this.linesProgress = { ...this.linesProgress, [key]: grade(this.linesProgress[key], right) };
		this.persist('lines', this.linesProgress);
		this.record(right ? { linesClean: 1, bestCombo: this.run.combo } : {});
	}

	/** Marks today's daily session as done */
	finishDay() {
		this.streak = extendStreak(this.streak);
		if (this.streak) this.persist('streak', this.streak);
		this.quest({ kind: 'session' });
		this.record();
	}

	/** Forgets this player's cards and progress (on this device, and in the account if signed in) */
	clearBlunders() {
		this.stopAnalysis();
		this.allCards = [];
		this.analyzed = {};
		this.progress = {};
		// Saved empty rather than removed, so the account's copy is emptied too
		this.persist('blunders', { cards: [], analyzed: {} });
		this.persist('progress', {});
		this.notes = {};
		this.persist('notes', {});
	}
}

export const player = new Player();
