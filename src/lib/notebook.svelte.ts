// The Notebook's studies ($lib/notebook.ts), saved in this browser's IndexedDB and, when signed
// in, on the account (/api/notebook). On load the two copies are merged study by study (the one
// changed last wins), so writing on a phone and a laptop both count.
import { load, save } from './storage';
import { isStudyList, mergeStudies, tombstone, type Study, type StudyReview } from './notebook';

const KEY = 'notebook';
const URL = '/api/notebook';
const WAIT_MS = 1500;

class Notebook {
	/** Every study, deleted ones included (as stubs), newest first */
	all = $state<Study[]>([]);
	ready = $state(false);
	private signedIn = false;
	private timer: ReturnType<typeof setTimeout> | undefined;

	/** The studies to show */
	studies = $derived(this.all.filter((s) => !s.deleted));

	byId(id: string) {
		return this.studies.find((s) => s.id === id);
	}

	/** Reads this browser's copy, then merges in the account's */
	async open(signedIn: boolean) {
		this.signedIn = signedIn;
		if (!this.ready) {
			const local = await load<unknown>(KEY);
			this.all = isStudyList(local) ? local : [];
			this.ready = true;
		}
		if (!signedIn) return;
		try {
			const res = await fetch(URL);
			const remote: unknown = res.ok ? await res.json() : null;
			if (!isStudyList(remote)) return;
			const merged = mergeStudies(this.all, remote);
			this.all = merged;
			await save(KEY, $state.snapshot(merged));
			if (JSON.stringify(merged) !== JSON.stringify(remote)) this.push();
		} catch {
			// offline: this browser's copy is enough, and the next load merges
		}
	}

	/** Saves a new or changed study */
	put(study: Study) {
		const next = { ...study, updated: Date.now() };
		this.all = [next, ...this.all.filter((s) => s.id !== study.id)];
		this.persist();
		return next;
	}

	/** Saves a quiz's review schedule. Not an edit, so `updated` stays as it was */
	setReview(id: string, review: StudyReview) {
		this.all = this.all.map((s) => (s.id === id ? { ...s, review } : s));
		this.persist();
	}

	remove(id: string) {
		const study = this.all.find((s) => s.id === id);
		if (!study) return;
		this.all = this.all.map((s) => (s.id === id ? tombstone(s) : s));
		this.persist();
	}

	private persist() {
		void save(KEY, $state.snapshot(this.all));
		if (this.signedIn) this.push();
	}

	// Typing saves on every key, so the account copy waits for a pause
	private push() {
		clearTimeout(this.timer);
		this.timer = setTimeout(() => this.send(), WAIT_MS);
	}

	/** Sends a waiting save now, e.g. when leaving the page */
	flush() {
		if (this.timer === undefined) return;
		clearTimeout(this.timer);
		this.send();
	}

	private send() {
		this.timer = undefined;
		const body = JSON.stringify({ studies: $state.snapshot(this.all) });
		fetch(URL, {
			method: 'PUT',
			headers: { 'content-type': 'application/json' },
			body,
			keepalive: body.length < 60_000
		}).catch(() => {
			// offline: this browser's copy has it, and the next load merges it in
		});
	}
}

export const notebook = new Notebook();
