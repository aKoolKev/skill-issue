<script lang="ts">
	import { BarChart, LineChart } from 'layerchart';
	import {
		Activity,
		CircleAlert,
		CircleCheck,
		CircleDashed,
		Clock,
		Database,
		GitCommitHorizontal,
		Globe,
		RefreshCw,
		ShieldCheck,
		Users
	} from '@lucide/svelte';
	import { refreshAll } from '$app/navigation';
	import { SERVICES, type ServiceId } from '$lib/services';
	import { pageTitle } from '$lib/title';

	// The owner's dashboard ($lib/server/admin.js): who uses the app, how much it's visited, and
	// whether each part of the stack is healthy. Every section shows its own error if its source
	// failed. Only for admins (+page.server.js).
	let { data } = $props();
	let refreshing = $state(false);

	async function refresh() {
		refreshing = true;
		await refreshAll();
		refreshing = false;
	}

	const number = (n: number) => n.toLocaleString();
	function bytes(n: number | null | undefined) {
		if (n == null) return '–';
		const units = ['B', 'KB', 'MB', 'GB'];
		let i = 0;
		while (n >= 1024 && i < units.length - 1) {
			n /= 1024;
			i++;
		}
		return `${n.toFixed(i ? 1 : 0)} ${units[i]}`;
	}
	const hours = (s: number | null | undefined) => (s == null ? '–' : `${(s / 3600).toFixed(1)} h`);
	const ago = (iso: string) => {
		const minutes = Math.round((Date.now() - Date.parse(iso)) / 60_000);
		if (minutes < 1) return 'just now';
		if (minutes < 60) return `${minutes} min ago`;
		const h = Math.round(minutes / 60);
		return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
	};
	const shortDay = (day: string) =>
		new Date(`${day}T00:00:00Z`).toLocaleDateString(undefined, {
			month: 'short',
			day: 'numeric',
			timeZone: 'UTC'
		});

	const usage = $derived(data.usage.ok ? data.usage.value : null);
	const traffic = $derived(data.traffic.ok ? data.traffic.value : null);
	const today = $derived(traffic?.daily.at(-1));
	const week = $derived(traffic?.daily.slice(-7).reduce((sum, d) => sum + d.views, 0) ?? 0);
	const signups = $derived(usage?.signups.map((d) => ({ ...d, label: shortDay(d.day) })) ?? []);
	const daily = $derived(
		traffic?.daily.map((d) => ({ ...d, date: new Date(`${d.day}T00:00:00Z`) })) ?? []
	);

	/** "Since Dec 1: compute 2.9 h, active 11.3 h, transfer 24.9 MB · Postgres 18, aws-us-east-1" */
	function neonLine(n: {
		periodStart: string | null;
		computeSeconds: number | null;
		activeSeconds: number | null;
		storageBytes: number | null;
		transferBytes: number | null;
		postgres: number;
		region: string;
	}) {
		const parts = [`compute ${hours(n.computeSeconds)}`, `active ${hours(n.activeSeconds)}`];
		if (n.storageBytes) parts.push(`storage ${bytes(n.storageBytes)}`);
		parts.push(`transfer ${bytes(n.transferBytes)}`);
		const since = n.periodStart ? `Since ${shortDay(n.periodStart.slice(0, 10))}` : 'This period';
		return `${since}: ${parts.join(', ')} · Postgres ${n.postgres}, ${n.region}`;
	}

	type Tone = 'good' | 'warn' | 'bad' | 'unknown';
	const TONES: Record<Tone, { icon: typeof CircleCheck; class: string; word: string }> = {
		good: { icon: CircleCheck, class: 'text-tint-success', word: 'OK' },
		warn: { icon: CircleAlert, class: 'text-tint-warning', word: 'Slow' },
		bad: { icon: CircleAlert, class: 'text-tint-error', word: 'Down' },
		unknown: { icon: CircleDashed, class: 'text-muted', word: 'Unknown' }
	};
	const healthTone = (h: string): Tone =>
		h === 'up' ? 'good' : h === 'slow' ? 'warn' : h === 'down' ? 'bad' : 'unknown';
	const runTone = (r: { status: string; conclusion: string | null }): Tone =>
		r.status !== 'completed'
			? 'unknown'
			: r.conclusion === 'success'
				? 'good'
				: r.conclusion === 'cancelled' || r.conclusion === 'skipped'
					? 'unknown'
					: 'bad';
	const runWord = (r: { status: string; conclusion: string | null }) =>
		r.status !== 'completed' ? 'Running' : (r.conclusion ?? 'done');
</script>

<svelte:head>
	<title>{pageTitle('Admin')}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#snippet tile(label: string, value: string | number, note?: string)}
	<div class="flex flex-col gap-0.5 card preset-filled-surface-100-900 p-4">
		<dt class="text-xs text-muted">{label}</dt>
		<dd class="text-2xl font-bold tabular-nums">{value}</dd>
		{#if note}<dd class="text-xs text-muted">{note}</dd>{/if}
	</div>
{/snippet}

{#snippet failed(error: string)}
	<p class="card preset-filled-surface-100-900 p-4 text-sm text-tint-error" role="alert">
		Couldn’t load this: {error}
	</p>
{/snippet}

{#snippet status(tone: Tone, word?: string)}
	{@const t = TONES[tone]}
	<span class="flex shrink-0 items-center gap-1.5 text-sm font-medium {t.class}">
		<t.icon class="size-4" aria-hidden="true" />
		{word ?? t.word}
	</span>
{/snippet}

<main class="page-enter mx-auto flex max-w-5xl flex-col gap-8 px-4 py-8">
	<header class="flex flex-wrap items-end justify-between gap-3">
		<div class="flex flex-col gap-1">
			<h1 class="flex items-center gap-3 h2">
				<ShieldCheck class="size-8 text-accent-icon" aria-hidden="true" /> Admin
			</h1>
			<p class="text-muted">Usage, traffic and the stack’s health. Only you can see this page.</p>
		</div>
		<button type="button" class="btn preset-tonal" disabled={refreshing} onclick={refresh}>
			<RefreshCw class="size-4 {refreshing ? 'animate-spin' : ''}" aria-hidden="true" /> Refresh
		</button>
	</header>

	<!-- People -->
	<section class="flex flex-col gap-3" aria-labelledby="people">
		<h2 id="people" class="flex items-center gap-2 h4">
			<Users class="size-5 text-accent-icon" aria-hidden="true" /> People
		</h2>
		{#if usage}
			<dl class="grid grid-cols-2 gap-3 md:grid-cols-4">
				{@render tile(
					'Accounts',
					number(usage.total),
					`${number(usage.linked)} linked a chess account`
				)}
				{@render tile(
					'New this week',
					number(usage.new_week),
					`${usage.new_day} today · ${usage.new_month} in 30 days`
				)}
				{@render tile(
					'Active this week',
					number(usage.active.week),
					`${usage.active.day} today · ${usage.active.month} in 30 days`
				)}
				{@render tile(
					'chess.com / Lichess',
					`${number(usage.linked - usage.lichess)} / ${number(usage.lichess)}`,
					'linked accounts'
				)}
			</dl>
			<figure class="flex flex-col gap-2 card preset-filled-surface-100-900 p-5">
				<figcaption class="flex flex-col gap-0.5">
					<span class="font-semibold">New accounts per day</span>
					<span class="text-sm text-muted"
						>The last 30 days. Active means their progress synced to their account.</span
					>
				</figcaption>
				<div class="h-40">
					<BarChart
						data={signups}
						x="label"
						y="count"
						series={[{ key: 'count', label: 'New accounts', color: 'var(--color-primary-500)' }]}
						legend={false}
						props={{ xAxis: { ticks: 6 } }}
					/>
				</div>
			</figure>
		{:else if !data.usage.ok}
			{@render failed(data.usage.error)}
		{/if}
	</section>

	<!-- Traffic -->
	<section class="flex flex-col gap-3" aria-labelledby="traffic">
		<h2 id="traffic" class="flex items-center gap-2 h4">
			<Activity class="size-5 text-accent-icon" aria-hidden="true" /> Traffic
		</h2>
		{#if traffic}
			<dl class="grid grid-cols-2 gap-3 md:grid-cols-4">
				{@render tile('Views today', number(today?.views ?? 0), 'UTC day')}
				{@render tile('Visits today', number(today?.visits ?? 0), 'a new tab or window')}
				{@render tile('Views this week', number(week))}
				{@render tile(
					'Signed in today',
					today?.views ? `${Math.round((today.signed_in / today.views) * 100)}%` : '–',
					'of views'
				)}
			</dl>
			{#if traffic.since}
				<figure class="flex flex-col gap-2 card preset-filled-surface-100-900 p-5">
					<figcaption class="flex flex-col gap-0.5">
						<span class="font-semibold">Views and visits per day</span>
						<span class="text-sm text-muted">
							Counted since {shortDay(traffic.since)}, with no cookies or anything that identifies
							anyone. Bots that don’t run JavaScript aren’t counted.
						</span>
					</figcaption>
					<div class="h-48">
						<LineChart
							data={daily}
							x="date"
							series={[
								{ key: 'views', label: 'Views', color: 'var(--color-primary-500)' },
								{ key: 'visits', label: 'Visits', color: 'var(--color-tertiary-500)' }
							]}
							legend
							points
							props={{ spline: { class: 'stroke-2' } }}
						/>
					</div>
				</figure>
				<div class="flex flex-col gap-2 card preset-filled-surface-100-900 p-5">
					<h3 class="text-base font-semibold">Most viewed pages, last 7 days</h3>
					<table class="w-full text-sm">
						<thead class="text-left text-xs text-muted">
							<tr>
								<th class="py-1 font-medium">Page</th>
								<th class="py-1 text-right font-medium">Views</th>
								<th class="py-1 text-right font-medium">Visits started</th>
							</tr>
						</thead>
						<tbody class="divide-y divide-surface-200-800">
							{#each traffic.pages as row (row.route)}
								<tr>
									<td class="py-1.5 font-mono text-xs break-all">{row.route}</td>
									<td class="py-1.5 text-right tabular-nums">{number(row.views)}</td>
									<td class="py-1.5 text-right tabular-nums">{number(row.visits)}</td>
								</tr>
							{:else}
								<tr><td colspan="3" class="py-2 text-muted">No views yet.</td></tr>
							{/each}
						</tbody>
					</table>
				</div>
			{:else}
				<p class="card preset-filled-surface-100-900 p-4 text-sm text-muted">
					Counting starts with this release; views show up here as people use the app.
				</p>
			{/if}
		{:else if !data.traffic.ok}
			{@render failed(data.traffic.error)}
		{/if}
	</section>

	<!-- The stack -->
	<section class="flex flex-col gap-3" aria-labelledby="stack">
		<h2 id="stack" class="flex items-center gap-2 h4">
			<Globe class="size-5 text-accent-icon" aria-hidden="true" /> The stack
		</h2>
		<ul class="flex flex-col divide-y divide-surface-200-800 card preset-filled-surface-100-900">
			<li class="flex flex-wrap items-center justify-between gap-2 p-4">
				<div class="flex flex-col gap-0.5">
					<span class="flex items-center gap-2 font-medium"
						><GitCommitHorizontal class="size-4 text-muted" aria-hidden="true" /> Netlify (this deploy)</span
					>
					<span class="text-sm text-muted">
						{#if data.build.sha === 'local'}
							A local build
						{:else}
							Commit <a
								class="anchor font-mono"
								href="https://github.com/{data.repo}/commit/{data.build.sha}"
								rel="noreferrer">{data.build.sha.slice(0, 7)}</a
							>, built {ago(data.build.time)}
						{/if}
					</span>
				</div>
				{@render status('good', 'Serving')}
			</li>

			<li class="flex flex-wrap items-center justify-between gap-2 p-4">
				<div class="flex min-w-0 flex-col gap-0.5">
					<span class="flex items-center gap-2 font-medium"
						><Database class="size-4 text-muted" aria-hidden="true" /> Neon Postgres</span
					>
					{#if data.db.ok}
						<span class="text-sm text-muted">
							{data.db.value.ms} ms round trip · {bytes(data.db.value.bytes)} ·
							{data.db.value.tables.map((t) => `${t.name} ${number(t.rows)} rows`).join(' · ')}
						</span>
					{:else}
						<span class="text-sm text-tint-error">{data.db.error}</span>
					{/if}
					{#if data.neon.ok}
						<span class="text-sm text-muted">
							{neonLine(data.neon.value)}
						</span>
					{:else}
						<span class="text-sm text-muted">Neon usage: {data.neon.error}</span>
					{/if}
				</div>
				{@render status(data.db.ok ? (data.db.value.ms > 1500 ? 'warn' : 'good') : 'bad')}
			</li>

			{#if data.services.ok}
				{#each Object.entries(data.services.value.services) as [id, s] (id)}
					<li class="flex flex-wrap items-center justify-between gap-2 p-4">
						<div class="flex flex-col gap-0.5">
							<span class="flex items-center gap-2 font-medium"
								><Globe class="size-4 text-muted" aria-hidden="true" />
								{SERVICES[id as ServiceId]?.name ?? id}</span
							>
							<span class="text-sm text-muted">
								{s.ms} ms · checked {ago(data.services.value.checked)}
								{#if s.health === 'unknown'}· it turned the check away (rate limit or bot check){/if}
							</span>
						</div>
						{@render status(healthTone(s.health))}
					</li>
				{/each}
			{:else}
				<li class="p-4 text-sm text-tint-error">Service checks: {data.services.error}</li>
			{/if}
		</ul>

		<div class="flex flex-col gap-2 card preset-filled-surface-100-900 p-5">
			<h3 class="flex items-center gap-2 text-base font-semibold">
				<Clock class="size-4 text-muted" aria-hidden="true" /> GitHub Actions
			</h3>
			{#if data.runs.ok}
				<ul class="flex flex-col divide-y divide-surface-200-800 text-sm">
					{#each data.runs.value as run (run.url)}
						<!-- Phones: the title gets its own line, the details and status below it -->
						<li class="flex flex-col gap-1 py-2 sm:flex-row sm:items-center sm:gap-3">
							<a class="min-w-0 truncate anchor sm:flex-1" href={run.url} rel="noreferrer"
								>{run.name}: {run.title}</a
							>
							<span class="flex items-center justify-between gap-3">
								<span class="min-w-0 truncate text-xs text-muted tabular-nums">
									{run.branch} · {ago(run.at)} · {Math.round(run.seconds)} s
								</span>
								{@render status(runTone(run), runWord(run))}
							</span>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="text-sm text-tint-error">{data.runs.error}</p>
			{/if}
		</div>
	</section>
</main>
