// Minutengenaue Simulation der Fertigungslinie im Werk Hamburg (Ebene 0–2)
// und die Sicht des MES darauf (Ebene 3).

import { PRODUCTS, SHIFT_MIN, setupMin, type ColorId, type ProductId } from './data.ts';
import { mulberry32 } from './planning.ts';

export type StageId = 'weld' | 'paint' | 'asm';

export const STAGES: { id: StageId; name: string; short: string; sps: string }[] = [
	{ id: 'weld', name: 'Schweißroboter R1', short: 'Schweißen', sps: 'SPS-1 (S7-1500)' },
	{ id: 'paint', name: 'Lackieranlage L2', short: 'Lackieren', sps: 'SPS-2 (S7-1500)' },
	{ id: 'asm', name: 'Montagelinie M3', short: 'Montage', sps: 'SPS-3 (S7-1200)' }
];

export type MachineStatus = 'aus' | 'läuft' | 'rüstet' | 'wartet' | 'störung' | 'fertig';
export type FaStatus = 'freigegeben' | 'in Arbeit' | 'fertig' | 'Rest offen';

export interface Fa {
	id: string;
	jobId: string;
	orderId: string;
	customer: string;
	product: ProductId;
	color: ColorId;
	qty: number;
	due: number;
	started: [number, number, number];
	done: [number, number, number];
	finished: [boolean, boolean, boolean];
	scrap: number;
	status: FaStatus;
	actStart?: number;
	actEnd?: number;
}

export interface Segment {
	fa: string;
	color: ColorId | null;
	kind: 'run' | 'setup' | 'down';
	start: number;
	end: number;
}

export interface Machine {
	id: StageId;
	status: MachineStatus;
	faIdx: number;
	unitRemaining: number;
	setupRemaining: number;
	downRemaining: number;
	color: ColorId | null;
	busy: number;
	setupTime: number;
	downTime: number;
	idle: number;
	count: number;
	segments: Segment[];
	alarm: string | null;
}

export interface Disturbance {
	machine: StageId;
	at: number;
	duration: number;
	cause: string;
	code: string;
}

export interface MesEvent {
	type:
		| 'fa-start'
		| 'fa-done'
		| 'setup'
		| 'scrap'
		| 'down'
		| 'repaired'
		| 'hour'
		| 'shift-end';
	t: number;
	fa?: Fa;
	machine?: StageId;
	data?: Record<string, unknown>;
}

export interface MesState {
	t: number;
	shiftEnd: number;
	fas: Fa[];
	machines: Machine[];
	disturbances: Disturbance[];
	ended: boolean;
	seed: number;
	jitter: boolean;
}

export function cycleTime(stage: number, product: ProductId): number {
	const p = PRODUCTS[product];
	return stage === 0 ? p.weld : stage === 1 ? p.paint : p.assembly;
}

export function newMachine(id: StageId): Machine {
	return {
		id,
		status: 'aus',
		faIdx: 0,
		unitRemaining: 0,
		setupRemaining: 0,
		downRemaining: 0,
		color: null,
		busy: 0,
		setupTime: 0,
		downTime: 0,
		idle: 0,
		count: 0,
		segments: [],
		alarm: null
	};
}

export function createMes(
	fas: Omit<Fa, 'started' | 'done' | 'finished' | 'scrap' | 'status'>[],
	seed = 7
): MesState {
	return {
		t: 0,
		shiftEnd: SHIFT_MIN,
		fas: fas.map((f) => ({
			...f,
			started: [0, 0, 0],
			done: [0, 0, 0],
			finished: [false, false, false],
			scrap: 0,
			status: 'freigegeben'
		})),
		machines: STAGES.map((s) => newMachine(s.id)),
		disturbances: [],
		ended: false,
		seed,
		jitter: true
	};
}

/** Wie viele Einheiten kommen insgesamt von der Vorstufe? */
function inflowTotal(s: number, fa: Fa): number {
	if (s === 0) return fa.qty;
	return fa.done[s - 1];
}

function checkFinished(s: number, fa: Fa): boolean {
	if (fa.finished[s]) return true;
	const upstreamDone = s === 0 ? true : fa.finished[s - 1];
	const processed = fa.done[s] + (s === 1 ? fa.scrap : 0);
	if (upstreamDone && processed >= inflowTotal(s, fa) && fa.started[s] >= inflowTotal(s, fa)) {
		fa.finished[s] = true;
		return true;
	}
	return false;
}

function addSegment(m: Machine, seg: Omit<Segment, 'end'>, t0: number, t1: number) {
	const last = m.segments[m.segments.length - 1];
	// kurze Wartezeiten (< 3 min) werden für die Darstellung zusammengefasst
	if (last && last.kind === seg.kind && last.fa === seg.fa && t0 - last.end < 3) {
		last.end = t1;
	} else {
		m.segments.push({ ...seg, start: t0, end: t1 });
	}
}

/**
 * Simuliert dt Minuten. rand liefert Zufallszahlen (Taktzeitschwankung, Ausschuss).
 * emit meldet relevante Ereignisse (für Datenfluss / Rückmeldungen).
 */
export function tick(
	st: MesState,
	dt: number,
	rand: () => number,
	emit: (e: MesEvent) => void = () => {}
) {
	if (st.ended) return;
	const t0 = st.t;
	const hourBefore = Math.floor(t0 / 60);

	st.machines.forEach((m, s) => {
		let used = 0;
		while (dt - used > 1e-9) {
			const now = t0 + used;
			const avail = dt - used;
			if (m.downRemaining > 0) {
				const d = Math.min(avail, m.downRemaining);
				m.downRemaining -= d;
				m.downTime += d;
				m.status = 'störung';
				addSegment(m, { fa: st.fas[m.faIdx]?.id ?? '', color: m.color, kind: 'down', start: now }, now, now + d);
				used += d;
				if (m.downRemaining <= 1e-9) {
					m.downRemaining = 0;
					m.alarm = null;
					emit({ type: 'repaired', t: now + d, machine: m.id });
				}
				continue;
			}
			if (m.setupRemaining > 0) {
				const d = Math.min(avail, m.setupRemaining);
				m.setupRemaining -= d;
				m.setupTime += d;
				m.status = 'rüstet';
				addSegment(m, { fa: st.fas[m.faIdx]?.id ?? '', color: m.color, kind: 'setup', start: now }, now, now + d);
				used += d;
				continue;
			}
			if (m.unitRemaining > 0) {
				const d = Math.min(avail, m.unitRemaining);
				m.unitRemaining -= d;
				m.busy += d;
				m.status = 'läuft';
				const fa = st.fas[m.faIdx];
				addSegment(m, { fa: fa.id, color: fa.color, kind: 'run', start: now }, now, now + d);
				used += d;
				if (m.unitRemaining <= 1e-9) {
					m.unitRemaining = 0;
					m.count++;
					if (s === 1 && st.jitter && rand() < 0.025) {
						fa.scrap++;
						emit({ type: 'scrap', t: now + d, fa, machine: m.id });
					} else {
						fa.done[s]++;
					}
					if (checkFinished(s, fa)) {
						if (s === 2) {
							fa.status = 'fertig';
							fa.actEnd = now + d;
							emit({ type: 'fa-done', t: now + d, fa });
						}
						m.faIdx++;
					}
				}
				continue;
			}
			// neue Einheit beginnen?
			const fa = st.fas[m.faIdx];
			if (!fa) {
				m.status = 'fertig';
				m.idle += avail;
				break;
			}
			if (checkFinished(s, fa)) {
				m.faIdx++;
				continue;
			}
			if (now >= st.shiftEnd - 1e-9) {
				m.status = 'aus';
				break;
			}
			const available = inflowTotal(s, fa) - fa.started[s];
			if (available <= 0) {
				m.status = 'wartet';
				m.idle += avail;
				break;
			}
			if (s === 1 && m.color !== fa.color) {
				m.setupRemaining = setupMin(m.color, fa.color);
				m.color = fa.color;
				emit({ type: 'setup', t: now, fa, machine: m.id, data: { minutes: m.setupRemaining } });
				continue;
			}
			if (s === 0 && fa.started[0] === 0) {
				fa.status = 'in Arbeit';
				fa.actStart = now;
				emit({ type: 'fa-start', t: now, fa });
			}
			fa.started[s]++;
			const base = cycleTime(s, fa.product);
			m.unitRemaining = st.jitter ? base * (0.97 + rand() * 0.09) : base;
		}
	});

	st.t = t0 + dt;
	if (Math.floor(st.t / 60) > hourBefore) emit({ type: 'hour', t: Math.floor(st.t / 60) * 60 });

	const allDone = st.fas.every((f) => f.status === 'fertig');
	const allStopped = st.machines.every(
		(m) => m.unitRemaining === 0 && m.setupRemaining === 0 && m.downRemaining === 0
	);
	if (allDone || (st.t >= st.shiftEnd && allStopped)) {
		st.ended = true;
		st.machines.forEach((m) => (m.status = allDone ? 'fertig' : 'aus'));
		for (const f of st.fas) if (f.status !== 'fertig' && f.started[0] > 0) f.status = 'Rest offen';
		emit({ type: 'shift-end', t: st.t });
	}
}

export function triggerDisturbance(st: MesState, stage: StageId, duration: number, cause: string, code: string) {
	const m = st.machines.find((x) => x.id === stage)!;
	m.downRemaining = duration;
	m.alarm = cause;
	m.status = 'störung';
	st.disturbances.push({ machine: stage, at: st.t, duration, cause, code });
}

/**
 * Prognose: deterministische Vorwärtssimulation ab dem aktuellen Zustand
 * ohne Schichtende. Liefert Fertigstellungszeitpunkte je FA und die
 * geplanten Belegungen je Maschine.
 */
export function forecast(st: MesState): { end: number; faEnd: Record<string, number>; segments: Segment[][] } {
	const copy: MesState = structuredClone(st);
	copy.shiftEnd = Infinity;
	copy.jitter = false;
	copy.ended = false;
	copy.machines.forEach((m) => (m.segments = []));
	const faEnd: Record<string, number> = {};
	for (const f of copy.fas) if (f.actEnd !== undefined) faEnd[f.id] = f.actEnd;
	let guard = 0;
	while (!copy.ended && guard++ < 2000) {
		tick(copy, 1, () => 0.5, (e) => {
			if (e.type === 'fa-done' && e.fa) faEnd[e.fa.id] = e.t;
		});
	}
	return { end: copy.t, faEnd, segments: copy.machines.map((m) => m.segments) };
}

/** OEE = Verfügbarkeit × Leistung × Qualität (vereinfacht) */
export function oee(st: MesState, m: Machine, s: number) {
	const planned = Math.max(1, Math.min(st.t, st.shiftEnd));
	const operating = Math.max(0, planned - m.downTime - m.setupTime);
	const availability = operating / planned;
	let ideal = 0;
	for (const f of st.fas) {
		const n = s === 1 ? f.done[1] + f.scrap : f.done[s];
		ideal += n * cycleTime(s, f.product);
	}
	const performance = operating > 0 ? Math.min(1, ideal / operating) : 0;
	let good = 0;
	let total = 0;
	for (const f of st.fas) {
		if (s === 1) {
			good += f.done[1];
			total += f.done[1] + f.scrap;
		} else {
			good += f.done[s];
			total += f.done[s];
		}
	}
	const quality = total > 0 ? good / total : 1;
	return { availability, performance, quality, oee: availability * performance * quality };
}

export function makeRand(seed: number) {
	return mulberry32(seed);
}
