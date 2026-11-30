// Planungslogik: klassische ERP-Sukzessivplanung vs. optimierende APS-Planung
// für den Engpass "Lackieranlage" im Werk Hamburg.

import {
	COLORS,
	DAY_CAP,
	DAYS,
	PRODUCTS,
	setupMin,
	type ColorId,
	type ProductId,
	type SalesOrder
} from './data.ts';

export interface Job {
	id: string; // Plan-/Fertigungsauftragsnummer
	orderId: string;
	customer: string;
	product: ProductId;
	color: ColorId;
	qty: number;
	due: number;
	isNew?: boolean;
}

export interface PlanSlot {
	job: Job;
	day: number;
	setup: number;
	/** Minuten ab Schichtbeginn */
	setupStart: number;
	start: number;
	end: number;
	late: boolean;
}

export interface Plan {
	byDay: PlanSlot[][];
	loads: number[];
	setupTotal: number;
	lateIds: string[];
	overloadDays: number[];
	maxLoadPct: number;
}

export const procTime = (j: Job) => j.qty * PRODUCTS[j.product].paint;

export function jobsFromOrders(orders: SalesOrder[], qtyOverride: Record<string, number> = {}): Job[] {
	return orders.map((o, i) => ({
		id: `PA-${String(9001 + i)}`,
		orderId: o.id,
		customer: o.customer,
		product: o.product,
		color: o.color,
		qty: qtyOverride[o.id] ?? o.qty,
		due: o.due,
		isNew: o.isNew
	}));
}

function buildPlan(dayLists: Job[][]): Plan {
	const byDay: PlanSlot[][] = [];
	const loads: number[] = [];
	let setupTotal = 0;
	const lateIds: string[] = [];
	dayLists.forEach((list, idx) => {
		const day = idx + 1;
		let t = 0;
		let color: ColorId | null = null;
		const slots: PlanSlot[] = [];
		for (const job of list) {
			const setup = setupMin(color, job.color);
			const setupStart = t;
			const start = t + setup;
			const end = start + procTime(job);
			const late = day > job.due;
			if (late) lateIds.push(job.orderId);
			slots.push({ job, day, setup, setupStart, start, end, late });
			setupTotal += setup;
			t = end;
			color = job.color;
		}
		byDay.push(slots);
		loads.push(t);
	});
	const overloadDays = loads.map((l, i) => (l > DAY_CAP ? i + 1 : 0)).filter((d) => d > 0);
	const maxLoadPct = Math.round((Math.max(...loads, 0) / DAY_CAP) * 100);
	return { byDay, loads, setupTotal, lateIds, overloadDays, maxLoadPct };
}

// ---------------------------------------------------------------------------
// ERP: Sukzessivplanung (Rückwärtsterminierung, unbegrenzte Kapazität)
// ---------------------------------------------------------------------------

/** ERP-Plan: Jeder Auftrag wird auf seinen Bedarfstag terminiert – Kapazität wird ignoriert. */
export function erpPlan(jobs: Job[]): Plan {
	const days: Job[][] = Array.from({ length: DAYS }, () => []);
	for (const j of jobs) days[Math.min(j.due, DAYS) - 1].push(j); // Reihenfolge = Auftragseingang
	return buildPlan(days);
}

// ---------------------------------------------------------------------------
// APS: optimierende Planung mit begrenzter Kapazität
// Entscheidungsvariable: Zuordnung Auftrag -> Tag. Innerhalb eines Tages wird
// immer von hell nach dunkel lackiert (Anlage ist morgens gereinigt).
// ---------------------------------------------------------------------------

export function sortLightToDark(list: Job[]): Job[] {
	return [...list].sort(
		(a, b) => COLORS[a.color].dark - COLORS[b.color].dark || a.due - b.due || a.id.localeCompare(b.id)
	);
}

export function planFromAssignment(jobs: Job[], assign: number[], nDays = DAYS): Plan {
	const days: Job[][] = Array.from({ length: nDays }, () => []);
	jobs.forEach((j, i) => days[assign[i] - 1].push(j));
	return buildPlan(days.map(sortLightToDark));
}

export interface Cost {
	total: number;
	overload: number;
	late: number;
	lateDays: number;
	setup: number;
	earliness: number;
}

/** Zielfunktion: Kapazität & Termine sind (fast) harte Restriktionen, dann Rüstzeit, dann Bestand */
export function costOf(plan: Plan): Cost {
	const overload = plan.loads.reduce((s, l) => s + Math.max(0, l - DAY_CAP), 0);
	const late = plan.lateIds.length;
	let earliness = 0;
	let lateDays = 0;
	plan.byDay.forEach((slots) =>
		slots.forEach((s) => {
			earliness += Math.max(0, s.job.due - s.day) * s.job.qty;
			lateDays += Math.max(0, s.day - s.job.due);
		})
	);
	const total = overload * 1000 + lateDays * 5000 + plan.setupTotal * 10 + earliness * 0.05;
	return { total, overload, late, lateDays, setup: plan.setupTotal, earliness };
}

export interface SearchProgress {
	evaluated: number;
	nodes: number;
	spaceSize: number;
	best: Plan;
	bestCost: Cost;
	bestAssign: number[];
	/** Verlauf: [geprüfte Pläne, Rüstzeit der besten Lösung] */
	trace: [number, number][];
	done: boolean;
}

/** Startlösung: Termin-orientiertes First-Fit (so würde ein Disponent per Hand vorgehen) */
function firstFit(jobs: Job[], minDay: number[], nDays: number): number[] {
	const load = new Array(nDays + 1).fill(0);
	const assign = new Array(jobs.length).fill(nDays);
	const order = jobs.map((_, i) => i).sort((a, b) => jobs[a].due - jobs[b].due);
	for (const i of order) {
		const need = procTime(jobs[i]) + 15;
		let d = minDay[i];
		while (d < nDays && load[d] + need + 10 > DAY_CAP) d++;
		assign[i] = d;
		load[d] += need;
	}
	return assign;
}

/**
 * Exakte Optimierung per Branch & Bound über die Tageszuordnung.
 * Als Generator implementiert, damit die Oberfläche die Suche animieren kann.
 * Da innerhalb eines Tages hell->dunkel sortiert wird, gilt exakt:
 * Rüstzeit(Tag) = 10 + 15 * (Anzahl Farben - 1) -> monotone untere Schranke.
 */
export function* searchPlans(
	jobs: Job[],
	opts: { minDay?: number[]; nDays?: number; chunk?: number } = {}
): Generator<SearchProgress, SearchProgress> {
	const nDays = opts.nDays ?? DAYS;
	const minDay = opts.minDay ?? jobs.map(() => 1);
	const chunk = opts.chunk ?? 250;
	const n = jobs.length;
	const order = jobs.map((_, i) => i).sort((a, b) => jobs[a].due - jobs[b].due || procTime(jobs[b]) - procTime(jobs[a]));

	let bestAssign = firstFit(jobs, minDay, nDays);
	let best = planFromAssignment(jobs, bestAssign, nDays);
	let bestCost = costOf(best);
	const spaceSize = minDay.reduce((p, m) => p * (nDays - m + 1), 1);
	const progress: SearchProgress = {
		evaluated: 1,
		nodes: 0,
		spaceSize,
		best,
		bestCost,
		bestAssign,
		trace: [[1, bestCost.setup]],
		done: false
	};

	const assign = new Array(n).fill(0);
	const load = new Array(nDays + 1).fill(0);
	const colors: Map<string, number>[] = Array.from({ length: nDays + 1 }, () => new Map());
	let lateDays = 0;
	let earliness = 0;

	const partialCost = () => {
		let overload = 0;
		let setup = 0;
		for (let d = 1; d <= nDays; d++) {
			const k = colors[d].size;
			if (k === 0) continue;
			const s = 10 + 15 * (k - 1);
			setup += s;
			overload += Math.max(0, load[d] + s - DAY_CAP);
		}
		return overload * 1000 + lateDays * 5000 + setup * 10 + earliness * 0.05;
	};

	function* rec(pos: number): Generator<SearchProgress, void> {
		progress.nodes++;
		if (progress.nodes % chunk === 0) yield progress;
		if (partialCost() >= bestCost.total - 1e-9) return;
		if (pos === n) {
			const plan = planFromAssignment(jobs, assign, nDays);
			const c = costOf(plan);
			progress.evaluated++;
			if (c.total < bestCost.total - 1e-9) {
				best = plan;
				bestCost = c;
				bestAssign = [...assign];
				Object.assign(progress, { best, bestCost, bestAssign });
				progress.trace = [...progress.trace, [progress.evaluated, c.setup]];
			}
			return;
		}
		const i = order[pos];
		const job = jobs[i];
		const p = procTime(job);
		for (let d = minDay[i]; d <= nDays; d++) {
			assign[i] = d;
			load[d] += p;
			const m = colors[d];
			m.set(job.color, (m.get(job.color) ?? 0) + 1);
			const isLate = Math.max(0, d - job.due);
			const early = Math.max(0, job.due - d) * job.qty;
			lateDays += isLate;
			earliness += early;
			yield* rec(pos + 1);
			lateDays -= isLate;
			earliness -= early;
			const c = m.get(job.color)! - 1;
			if (c === 0) m.delete(job.color);
			else m.set(job.color, c);
			load[d] -= p;
		}
	}

	yield* rec(0);
	progress.done = true;
	progress.trace = [...progress.trace, [progress.evaluated, bestCost.setup]];
	return progress;
}

/** Komplette Suche ohne Animation */
export function optimize(jobs: Job[], opts: { minDay?: number[]; nDays?: number } = {}): SearchProgress {
	const gen = searchPlans(jobs, { ...opts, chunk: 1e9 });
	let r = gen.next();
	while (!r.done) r = gen.next();
	return r.value;
}

/** Deterministischer Zufallszahlengenerator, damit die Demo immer gleich läuft */
export function mulberry32(seed: number) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

// ---------------------------------------------------------------------------
// Materialbedarfsplanung (Stücklistenauflösung, Stufe 2 der Sukzessivplanung)
// ---------------------------------------------------------------------------

export interface MaterialRow {
	id: string;
	name: string;
	gross: number;
	stock: number;
	net: number;
	wbz: number;
	/** Aufträge, deren Bedarf nicht aus dem Bestand gedeckt ist */
	shortFor: { orderId: string; qty: number; due: number }[];
}

export function materialCheck(jobs: Job[], components: import('./data.ts').Component[]): MaterialRow[] {
	const byDue = [...jobs].sort((a, b) => a.due - b.due || a.orderId.localeCompare(b.orderId));
	return components.map((c) => {
		let gross = 0;
		let left = c.stock;
		const shortFor: MaterialRow['shortFor'] = [];
		for (const j of byDue) {
			const need = (c.usage[j.product] ?? 0) * j.qty;
			if (!need) continue;
			gross += need;
			const take = Math.min(left, need);
			left -= take;
			if (take < need) shortFor.push({ orderId: j.orderId, qty: need - take, due: j.due });
		}
		return { id: c.id, name: c.name, gross, stock: c.stock, net: Math.max(0, gross - c.stock), wbz: c.wbz, shortFor };
	});
}
