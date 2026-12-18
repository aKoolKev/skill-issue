import { sql } from 'drizzle-orm';
import { NEON_API_KEY, NEON_PROJECT_ID } from '$app/env/private';
import { db } from './db';
import { checkServices } from './status';

// What /admin shows: how many people use the app, how much it's visited, and how the stack is
// doing. Each part is fetched on its own and fails on its own (an error says which), so one
// broken source doesn't blank the page.

const REPO = 'aKoolKev/skill-issue';

/** @template T @param {() => Promise<T>} get @returns {Promise<{ ok: true, value: T } | { ok: false, error: string }>} */
async function attempt(get) {
	try {
		return { ok: true, value: await get() };
	} catch (e) {
		return { ok: false, error: e instanceof Error ? e.message : String(e) };
	}
}

/** @param {import('drizzle-orm').SQL} query */
const rows = async (query) => /** @type {Record<string, any>[]} */ ((await db.execute(query)).rows);

// Test accounts (@example.com, removed daily by netlify/functions/clean-test-accounts.mjs) never
// count: only real people's profiles and progress
const REAL = sql`user_id in (select id from neon_auth."user" where email not ilike '%@example.com')`;

/** Accounts: total, new, active (their progress synced) and which site they linked */
async function people() {
	const [counts] = await rows(sql`
		select
			count(*)::int as total,
			count(*) filter (where created_at > now() - interval '1 day')::int as new_day,
			count(*) filter (where created_at > now() - interval '7 days')::int as new_week,
			count(*) filter (where created_at > now() - interval '30 days')::int as new_month,
			count(chess_username)::int as linked,
			count(*) filter (where chess_username like '%@lichess')::int as lichess
		from profiles where ${REAL}`);
	const [active] = await rows(sql`
		select
			count(distinct user_id) filter (where updated_at > now() - interval '1 day')::int as day,
			count(distinct user_id) filter (where updated_at > now() - interval '7 days')::int as week,
			count(distinct user_id) filter (where updated_at > now() - interval '30 days')::int as month
		from player_data where ${REAL}`);
	const signups = await rows(sql`
		select to_char(d, 'YYYY-MM-DD') as day, count(p.user_id)::int as count
		from generate_series((now() at time zone 'utc')::date - 29, (now() at time zone 'utc')::date, interval '1 day') d
		left join profiles p on (p.created_at at time zone 'utc')::date = d::date and p.${REAL}
		group by d order by d`);
	return {
		total: Number(counts.total),
		new_day: Number(counts.new_day),
		new_week: Number(counts.new_week),
		new_month: Number(counts.new_month),
		linked: Number(counts.linked),
		lichess: Number(counts.lichess),
		active: { day: Number(active.day), week: Number(active.week), month: Number(active.month) },
		signups: signups.map((d) => ({ day: String(d.day), count: Number(d.count) }))
	};
}

/** Page views and visits per day (30 days), and the most viewed pages this week */
async function visits() {
	const daily = await rows(sql`
		select to_char(d, 'YYYY-MM-DD') as day,
			coalesce(sum(t.views), 0)::int as views,
			coalesce(sum(t.visits), 0)::int as visits,
			coalesce(sum(t.signed_in), 0)::int as signed_in
		from generate_series((now() at time zone 'utc')::date - 29, (now() at time zone 'utc')::date, interval '1 day') d
		left join traffic t on t.day = d::date
		group by d order by d`);
	const pages = await rows(sql`
		select route, sum(views)::int as views, sum(visits)::int as visits
		from traffic where day > (now() at time zone 'utc')::date - 7
		group by route order by views desc limit 12`);
	const [since] = await rows(sql`select to_char(min(day), 'YYYY-MM-DD') as day from traffic`);
	return {
		daily: daily.map((d) => ({
			day: String(d.day),
			views: Number(d.views),
			visits: Number(d.visits),
			signed_in: Number(d.signed_in)
		})),
		pages: pages.map((p) => ({
			route: String(p.route),
			views: Number(p.views),
			visits: Number(p.visits)
		})),
		/** @type {string | null} */
		since: since?.day ?? null
	};
}

/** The database: size, rows per table, and how long a round trip takes */
async function database() {
	const started = Date.now();
	await rows(sql`select 1`);
	const ms = Date.now() - started;
	const [size] = await rows(sql`select pg_database_size(current_database())::bigint as bytes`);
	const tables = await rows(sql`
		select relname as name, n_live_tup::int as rows, pg_total_relation_size(relid)::bigint as bytes
		from pg_stat_user_tables where schemaname = 'public' order by pg_total_relation_size(relid) desc`);
	return {
		ms,
		bytes: Number(size.bytes),
		tables: tables.map((t) => ({
			name: String(t.name),
			rows: Number(t.rows),
			bytes: Number(t.bytes)
		}))
	};
}

/** Neon's own numbers for this billing period (needs NEON_API_KEY and NEON_PROJECT_ID) */
async function neon() {
	if (!NEON_API_KEY || !NEON_PROJECT_ID) throw new Error('NEON_API_KEY or NEON_PROJECT_ID not set');
	const res = await fetch(`https://console.neon.tech/api/v2/projects/${NEON_PROJECT_ID}`, {
		headers: { authorization: `Bearer ${NEON_API_KEY}`, accept: 'application/json' },
		signal: AbortSignal.timeout(6000)
	});
	if (!res.ok) throw new Error(`Neon API answered ${res.status}`);
	const { project: p } = await res.json();
	return {
		region: p.region_id,
		postgres: p.pg_version,
		storageBytes: p.synthetic_storage_size ?? null,
		computeSeconds: p.compute_time_seconds ?? null,
		activeSeconds: p.active_time_seconds ?? null,
		transferBytes: p.data_transfer_bytes ?? null,
		periodStart: p.consumption_period_start ?? null
	};
}

/** @type {{ at: number, value: any } | undefined} */
let runsCache;
/** The latest GitHub Actions runs (public API, no token: cached 5 minutes to stay under its limit) */
async function builds() {
	if (runsCache && Date.now() - runsCache.at < 5 * 60_000) return runsCache.value;
	const res = await fetch(`https://api.github.com/repos/${REPO}/actions/runs?per_page=6`, {
		headers: { accept: 'application/vnd.github+json', 'user-agent': 'SkillIssue-admin' },
		signal: AbortSignal.timeout(6000)
	});
	if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
	const { workflow_runs } = await res.json();
	const value = workflow_runs.map((/** @type {any} */ r) => ({
		name: r.name,
		title: r.display_title,
		branch: r.head_branch,
		status: r.status,
		conclusion: r.conclusion,
		at: r.created_at,
		seconds: Math.max(
			0,
			(Date.parse(r.updated_at) - Date.parse(r.run_started_at ?? r.created_at)) / 1000
		),
		url: r.html_url
	}));
	runsCache = { at: Date.now(), value };
	return value;
}

export async function adminData() {
	const [usage, traffic, db, neonUsage, runs, services] = await Promise.all([
		attempt(people),
		attempt(visits),
		attempt(database),
		attempt(neon),
		attempt(builds),
		attempt(() => checkServices())
	]);
	return { usage, traffic, db, neon: neonUsage, runs, services, repo: REPO };
}
