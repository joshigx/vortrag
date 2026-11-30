// Zentraler, reaktiver Zustand der Demo (Svelte 5 Runes).

import { BACKLOG, COLORS, COMPONENTS, NEW_ORDER, PRODUCTS, SHIFT_MIN, fmtClock, type SalesOrder } from './data.ts';
import {
	erpPlan,
	jobsFromOrders,
	materialCheck,
	optimize,
	searchPlans,
	type Job,
	type Plan,
	type SearchProgress
} from './planning.ts';
import {
	createMes,
	forecast,
	makeRand,
	tick,
	triggerDisturbance,
	STAGES,
	type Fa,
	type MesEvent,
	type MesState,
	type Segment,
	type StageId
} from './mes.ts';
import * as P from './payloads.ts';

export type Tab = 'start' | 'erp' | 'aps' | 'mes' | 'halle' | 'fazit';
export type NodeId = 'KUNDE' | 'SC' | 'APS' | 'ERP' | 'MES' | 'SCADA' | 'SPS' | 'FELD';
export type MsgKind = 'plan' | 'ist' | 'alarm' | 'info';

export interface Msg {
	id: number;
	time: string;
	from: NodeId;
	to: NodeId;
	kind: MsgKind;
	title: string;
	detail?: string;
	protocol: string;
	payload?: string;
	born: number;
}

export interface Confirmation {
	id: number;
	time: string;
	fa: string;
	orderId: string;
	type: 'Start' | 'Zwischen' | 'Fertig' | 'Störung' | 'Maßnahme' | 'Schichtende';
	good: number;
	scrap: number;
	text: string;
}

export interface Alert {
	id: string;
	severity: 'hoch' | 'mittel' | 'info';
	text: string;
	resolved: boolean;
	source: string;
}

export const NEW_ID = NEW_ORDER.id;
export const APS_NEW_QTY = 20;
/** Zusage des Lieferanten AkkuTec über das Lieferantenportal (Collaboration) */
export const SUPPLIER_COMMIT = { component: 'M-350', qty: 20, day: 2 };

export const ATP_STEPS = [
	{ node: 'plant-hh', title: 'Werk Hamburg', text: 'Fertigwarenbestand: 0 Stk', qty: 0, day: null },
	{ node: 'dc', title: 'Zentrallager Kassel', text: '30 Stk verfügbar → reserviert, Lieferung Tag 2', qty: 30, day: 2 },
	{ node: 'plant-l', title: 'Werk Leipzig', text: '10 Stk verfügbar → Umlagerung, Lieferung Tag 3', qty: 10, day: 3 },
	{
		node: 'sup-akku',
		title: 'Lieferant AkkuTec (Lieferantenportal)',
		text: '20 Akkus bis Tag 2 zugesagt – das ERP rechnet nur mit der Stammdaten-Wiederbeschaffungszeit von 5 Tagen',
		qty: 20,
		day: 2
	},
	{
		node: 'plant-hh',
		title: 'Capable-to-Promise Werk Hamburg',
		text: 'Restmenge 20 Stk: Akkus ✓ (Bestand + Zusage AkkuTec), Kapazität Lackieranlage bis Tag 3 ✓',
		qty: 20,
		day: 3
	},
	{ node: 'cust', title: 'Ergebnis', text: '60 Stk zum Wunschtermin Tag 3 bestätigt', qty: 60, day: 3 }
] as const;

export const DISTURBANCES: Record<StageId, { duration: number; cause: string; code: string; sensor: string }> = {
	weld: { duration: 40, cause: 'Drahtvorschub blockiert', code: 'A-1107', sensor: 'Vorschubmotor: Strom 0 A' },
	paint: { duration: 70, cause: 'Druckabfall Farbpumpe P2', code: 'A-2041', sensor: 'Drucksensor P2: 0,4 bar (< 2,5 bar)' },
	asm: { duration: 30, cause: 'Schrauber: Drehmoment außer Toleranz', code: 'A-3012', sensor: 'Drehmoment 4,1 Nm (Soll 6 ± 0,5)' }
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

class Demo {
	tab = $state<Tab>('start');
	tourOpen = $state(true);
	step = $state(0);
	messages = $state<Msg[]>([]);
	selectedMsg = $state<number | null>(null);
	signals = $state(0);
	private msgSeq = 0;
	private runId = 0;

	// ---------------- ERP
	orders = $state<SalesOrder[]>(structuredClone(BACKLOG));
	orderFormOpen = $state(false);
	newOrderEntered = $state(false);
	mrpStage = $state(0);

	// ---------------- APS
	atpStep = $state(-1);
	atpDone = $state(false);
	search = $state.raw<SearchProgress | null>(null);
	optimizing = $state(false);
	transferred = $state(false);

	// ---------------- ERP Fertigung
	released = $state(false);
	confirmations = $state<Confirmation[]>([]);

	// ---------------- MES
	mes = $state<MesState | null>(null);
	running = $state(false);
	speed = $state(10);
	soll = $state.raw<Segment[][]>([]);
	sollFaEnd = $state.raw<Record<string, number>>({});
	sollEnd = $state(0);
	prognosis = $state.raw<ReturnType<typeof forecast> | null>(null);
	decision = $state<'none' | 'overtime' | 'defer'>('none');
	overtime = $state(0);
	erpLastUpdate = $state<number | null>(null);
	alarmKnownAt = $state<number | null>(null);
	private rand = makeRand(7);
	private raf = 0;
	private lastTs = 0;
	private acc = 0;

	// ---------------- Neuplanung nach Schichtende
	replan = $state.raw<SearchProgress | null>(null);
	remainder = $state.raw<Job | null>(null);

	// ---------------- abgeleitete Werte
	erpJobs = $derived(jobsFromOrders(this.orders));
	erpPlan = $derived(erpPlan(this.erpJobs));
	apsJobs = $derived(jobsFromOrders(this.orders, this.atpDone ? { [NEW_ID]: APS_NEW_QTY } : {}));
	apsStartPlan = $derived(erpPlan(this.apsJobs));
	apsPlan = $derived(this.search?.done ? this.search.best : null);
	material = $derived(materialCheck(this.erpJobs, COMPONENTS));
	apsMaterial = $derived(
		materialCheck(
			this.apsJobs,
			COMPONENTS.map((c) =>
				this.atpDone && c.id === SUPPLIER_COMMIT.component ? { ...c, stock: c.stock + SUPPLIER_COMMIT.qty } : c
			)
		)
	);
	clock = $derived(this.mes ? fmtClock(this.mes.t) : null);
	newOrder = $derived(this.orders.find((o) => o.id === NEW_ID) ?? null);
	activeDisturbance = $derived(
		this.mes?.machines.find((m) => m.downRemaining > 0) ? this.mes.disturbances[this.mes.disturbances.length - 1] : null
	);
	overrun = $derived(this.prognosis ? Math.max(0, Math.round(this.prognosis.end - SHIFT_MIN)) : 0);
	alerts = $derived(this.computeAlerts());

	// =====================================================================
	// Datenfluss
	// =====================================================================
	send(m: Omit<Msg, 'id' | 'time' | 'born'>, delay = 0) {
		const run = this.runId;
		const go = () => {
			if (run !== this.runId) return;
			const time = this.mes && (this.running || this.mes.t > 0) ? `Mo ${fmtClock(this.mes.t)}` : 'Fr · Planung';
			this.messages = [{ ...m, id: ++this.msgSeq, time, born: performance.now() }, ...this.messages].slice(0, 250);
		};
		if (delay > 0) setTimeout(go, delay);
		else go();
	}

	// =====================================================================
	// Tour / Navigation
	// =====================================================================
	goto(tab: Tab) {
		this.tab = tab;
		if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
	}

	// =====================================================================
	// ERP
	// =====================================================================
	enterOrder() {
		if (this.newOrderEntered) return;
		this.orders = [...this.orders, structuredClone(NEW_ORDER)];
		this.newOrderEntered = true;
		this.orderFormOpen = false;
		this.send({
			from: 'KUNDE',
			to: 'ERP',
			kind: 'info',
			title: `Kundenauftrag ${NEW_ID}: 60× E-Bike schwarz`,
			detail: 'Fahrradhaus Schmidt bestellt elektronisch, Wunschtermin Tag 3.',
			protocol: 'EDI (EDIFACT ORDERS)',
			payload: P.ediOrder(NEW_ORDER)
		});
		this.send(
			{
				from: 'ERP',
				to: 'APS',
				kind: 'info',
				title: `Auftrag ${NEW_ID} an APS übertragen`,
				detail: 'Stamm- und Bewegungsdaten werden laufend ins APS repliziert.',
				protocol: 'CIF (Core Interface)',
				payload: P.cifOrderTransfer(NEW_ORDER)
			},
			700
		);
	}

	async runMrp() {
		if (this.mrpStage > 0 && this.mrpStage < 5) return;
		const run = this.runId;
		for (let s = 1; s <= 5; s++) {
			this.mrpStage = s;
			await sleep(s === 5 ? 0 : 900);
			if (run !== this.runId) return;
		}
	}

	// =====================================================================
	// APS
	// =====================================================================
	async runAtp() {
		if (!this.newOrderEntered || this.atpStep >= 0) return;
		const run = this.runId;
		this.send({
			from: 'APS',
			to: 'SC',
			kind: 'info',
			title: 'Global ATP: Abfrage bei Werken, Lager und Lieferant',
			detail: 'Eigene Standorte und der Akku-Lieferant AkkuTec (über das Lieferantenportal) werden abgefragt.',
			protocol: 'APS-Netzwerkmodell / Collaboration',
			payload: P.atpQuery()
		});
		for (let i = 0; i < ATP_STEPS.length; i++) {
			this.atpStep = i;
			await sleep(1300);
			if (run !== this.runId) return;
		}
		// CTP-Prüfung wirklich rechnen: Ist mit 20 Stück ein termingerechter Plan möglich?
		this.atpDone = true;
		this.send({
			from: 'SC',
			to: 'APS',
			kind: 'ist',
			title: 'Kassel 30 · Leipzig 10 · Hamburg 0 · AkkuTec: 20 Akkus bis Tag 2',
			detail: 'Die Lieferzusage kommt direkt vom Geschäftspartner – nicht aus den eigenen Stammdaten.',
			protocol: 'APS-Netzwerkmodell / Lieferantenportal'
		});
		this.send(
			{
				from: 'APS',
				to: 'ERP',
				kind: 'plan',
				title: `Liefertermin ${NEW_ID} bestätigt: Tag 3`,
				detail: '30 Stk Kassel + 10 Stk Leipzig + 20 Stk Eigenfertigung Hamburg (Akkus von AkkuTec bis Tag 2)',
				protocol: 'CIF (Core Interface)'
			},
			600
		);
	}

	ctpFeasible = $derived.by(() => {
		if (!this.atpDone) return null;
		return optimize(this.apsJobs).bestCost.late === 0;
	});

	async runOptimization() {
		if (!this.atpDone || this.optimizing) return;
		const run = this.runId;
		this.optimizing = true;
		const gen = searchPlans(this.apsJobs, { chunk: 4 });
		let r = gen.next();
		this.search = { ...r.value };
		await sleep(700);
		while (!r.done) {
			if (run !== this.runId) return;
			r = gen.next();
			this.search = { ...r.value };
			await sleep(45);
		}
		this.search = { ...r.value };
		this.optimizing = false;
	}

	transferPlan() {
		if (!this.apsPlan || this.transferred) return;
		this.transferred = true;
		const list = this.apsPlan.byDay.flatMap((slots) => slots.map((s) => ({ job: s.job, day: s.day })));
		this.send({
			from: 'APS',
			to: 'ERP',
			kind: 'plan',
			title: `${list.length} optimierte Planaufträge an ERP`,
			detail: 'Termine und Reihenfolge der Lackieranlage für Tag 1–5.',
			protocol: 'CIF (Core Interface)',
			payload: P.plannedOrders(list)
		});
	}

	// =====================================================================
	// ERP -> MES
	// =====================================================================
	releaseDay1() {
		if (!this.apsPlan || this.released) return;
		this.released = true;
		const day1 = this.apsPlan.byDay[0];
		const fas = day1.map((s, i) => ({
			id: `FA-${100001 + i}`,
			jobId: s.job.id,
			orderId: s.job.orderId,
			customer: s.job.customer,
			product: s.job.product,
			color: s.job.color,
			qty: s.job.qty,
			due: s.job.due
		}));
		this.mes = createMes(fas);
		const f = forecast($state.snapshot(this.mes) as MesState);
		this.soll = f.segments;
		this.sollFaEnd = f.faEnd;
		this.sollEnd = f.end;
		this.prognosis = f;
		this.send({
			from: 'ERP',
			to: 'MES',
			kind: 'plan',
			title: `${fas.length} Fertigungsaufträge für Montag freigegeben`,
			detail: fas.map((x) => `${x.id} (${x.qty}× ${PRODUCTS[x.product].short} ${COLORS[x.color].name})`).join(', '),
			protocol: 'ISA-95 / B2MML ProductionSchedule',
			payload: P.productionSchedule(this.mes.fas)
		});
	}

	// =====================================================================
	// MES-Simulation
	// =====================================================================
	start() {
		if (!this.mes || this.mes.ended) return;
		if (this.running) return;
		this.running = true;
		this.lastTs = 0;
		if (this.mes.t === 0) {
			this.send({
				from: 'MES',
				to: 'SPS',
				kind: 'plan',
				title: 'Schichtstart: Auftragsdaten an Linie',
				detail: 'Programmnummern und Sollmengen werden an die Steuerungen geschrieben.',
				protocol: 'OPC UA (Write)',
				payload: P.opcuaWrite('Linie.Auftrag', this.mes.fas[0].id)
			});
		}
		this.raf = requestAnimationFrame(this.loop);
	}

	pause() {
		this.running = false;
		cancelAnimationFrame(this.raf);
	}

	private loop = (ts: number) => {
		if (!this.running || !this.mes) return;
		const dt = this.lastTs ? Math.min(0.1, (ts - this.lastTs) / 1000) : 0;
		this.lastTs = ts;
		this.acc += dt * this.speed;
		let steps = 0;
		while (this.acc >= 1 && steps < 60 && !this.mes.ended) {
			tick(this.mes, 1, this.rand, this.onEvent);
			this.acc -= 1;
			steps++;
			if (this.mes.t % 5 === 0) this.updatePrognosis();
		}
		if (steps) this.signals += steps * 14;
		if (this.mes.ended) {
			this.running = false;
			this.updatePrognosis();
			return;
		}
		this.raf = requestAnimationFrame(this.loop);
	};

	updatePrognosis() {
		if (!this.mes) return;
		this.prognosis = forecast($state.snapshot(this.mes) as MesState);
	}


	private confirm(c: Omit<Confirmation, 'id' | 'time'>, t: number) {
		this.confirmations = [{ ...c, id: this.confirmations.length + 1, time: fmtClock(t) }, ...this.confirmations];
		this.erpLastUpdate = t;
	}

	private onEvent = (e: MesEvent) => {
		const st = this.mes!;
		switch (e.type) {
			case 'fa-start': {
				const fa = e.fa!;
				this.send({
					from: 'MES',
					to: 'SPS',
					kind: 'plan',
					title: `Programm „${PRODUCTS[fa.product].short}-Rahmen“ an Schweißroboter`,
					protocol: 'OPC UA (Write)',
					payload: P.opcuaWrite('Schweissroboter.Programm', `${fa.product}_RAHMEN`)
				});
				this.send({
					from: 'MES',
					to: 'ERP',
					kind: 'ist',
					title: `Rückmeldung: ${fa.id} gestartet`,
					protocol: 'ISA-95 / B2MML ProductionPerformance',
					payload: P.productionPerformance(fa, e.t, false)
				});
				this.confirm({ fa: fa.id, orderId: fa.orderId, type: 'Start', good: 0, scrap: 0, text: 'Auftrag gestartet' }, e.t);
				break;
			}
			case 'setup': {
				const fa = e.fa!;
				this.send({
					from: 'MES',
					to: 'SPS',
					kind: 'plan',
					title: `Farbrezept „${COLORS[fa.color].name}“ laden (Rüsten ${e.data?.minutes} min)`,
					protocol: 'OPC UA (Write)',
					payload: P.opcuaWrite('Lackieranlage.Rezept', fa.color.toUpperCase())
				});
				break;
			}
			case 'scrap': {
				const fa = e.fa!;
				this.send({
					from: 'FELD',
					to: 'MES',
					kind: 'ist',
					title: `Kameraprüfung: Lackfehler → 1 Ausschuss (${fa.id})`,
					protocol: 'Sensor → SPS → OPC UA',
					payload: P.opcuaNotification({ 'Pruefkamera.Ergebnis': 'NIO', 'Pruefkamera.Fehler': 'Laeufer', Auftrag: fa.id })
				});
				break;
			}
			case 'hour': {
				const active = st.fas.filter((f) => f.status === 'in Arbeit');
				if (active.length === 0) break;
				for (const fa of active) {
					this.confirm(
						{ fa: fa.id, orderId: fa.orderId, type: 'Zwischen', good: fa.done[2], scrap: fa.scrap, text: `Stand ${fmtClock(e.t)}` },
						e.t
					);
				}
				this.send({
					from: 'MES',
					to: 'ERP',
					kind: 'ist',
					title: `Zwischenrückmeldung ${fmtClock(e.t)}: ${active.map((f) => `${f.id} ${f.done[2]}/${f.qty}`).join(', ')}`,
					protocol: 'ISA-95 / B2MML ProductionPerformance',
					payload: P.productionPerformance(active[0], e.t, false)
				});
				break;
			}
			case 'fa-done': {
				const fa = e.fa!;
				this.confirm(
					{ fa: fa.id, orderId: fa.orderId, type: 'Fertig', good: fa.done[2], scrap: fa.scrap, text: 'Endrückmeldung, Wareneingang Fertigwaren' },
					e.t
				);
				this.send({
					from: 'MES',
					to: 'ERP',
					kind: 'ist',
					title: `Fertigmeldung ${fa.id}: ${fa.done[2]} gut, ${fa.scrap} Ausschuss`,
					detail: 'Ist-Mengen, Ist-Zeiten und Materialverbrauch für Bestandsführung und Kalkulation.',
					protocol: 'ISA-95 / B2MML ProductionPerformance',
					payload: P.productionPerformance(fa, e.t, true)
				});
				break;
			}
			case 'repaired': {
				const d = DISTURBANCES[e.machine!];
				this.send({
					from: 'SPS',
					to: 'MES',
					kind: 'ist',
					title: `${STAGES.find((s) => s.id === e.machine)!.name} wieder betriebsbereit`,
					protocol: 'OPC UA (Subscription)',
					payload: P.opcuaNotification({ [`${e.machine}.Status`]: 'RUN', [`${e.machine}.Alarm`]: false })
				});
				this.send(
					{
						from: 'MES',
						to: 'ERP',
						kind: 'ist',
						title: `Störung ${d.code} behoben – Stillstand ${d.duration} min`,
						protocol: 'ISA-95 / B2MML (Equipment/Maintenance)'
					},
					300
				);
				this.updatePrognosis();
				break;
			}
			case 'shift-end':
				// asynchron, damit tick() sauber beendet wird
				setTimeout(() => this.onShiftEnd(), 50);
				break;
		}
	};

	disturb(stage: StageId) {
		if (!this.mes || this.mes.ended || this.activeDisturbance) return;
		const d = DISTURBANCES[stage];
		const name = STAGES.find((s) => s.id === stage)!.name;
		triggerDisturbance(this.mes, stage, d.duration, d.cause, d.code);
		const t = this.mes.t;
		this.alarmKnownAt = t;
		this.erpLastUpdate = t;
		this.updatePrognosis();
		this.send({ from: 'FELD', to: 'SPS', kind: 'alarm', title: d.sensor, protocol: 'IO-Link / 4–20 mA' });
		this.send(
			{
				from: 'SPS',
				to: 'SCADA',
				kind: 'alarm',
				title: `Alarm ${d.code}: ${d.cause} – Anlage gestoppt`,
				protocol: 'PROFINET / OPC UA Alarms & Conditions'
			},
			350
		);
		this.send(
			{
				from: 'SCADA',
				to: 'MES',
				kind: 'alarm',
				title: `Störmeldung ${name}`,
				protocol: 'OPC UA (Subscription)',
				payload: P.opcuaNotification({ [`${stage}.Status`]: 'STOERUNG', [`${stage}.Alarm`]: d.code, [`${stage}.Text`]: d.cause })
			},
			700
		);
		this.send(
			{
				from: 'MES',
				to: 'ERP',
				kind: 'alarm',
				title: `Störmeldung + Instandhaltungsauftrag (geschätzt ${d.duration} min)`,
				detail: `Prognose Schichtende: ${fmtClock(this.prognosis?.end ?? 0)}`,
				protocol: 'ISA-95 / B2MML (Equipment/Maintenance)'
			},
			1100
		);
		this.send(
			{
				from: 'ERP',
				to: 'APS',
				kind: 'alarm',
				title: `Kapazitätsreduktion ${name} Tag 1 (−${d.duration} min)`,
				protocol: 'CIF (Core Interface)'
			},
			1500
		);
	}

	decide(choice: 'overtime' | 'defer') {
		if (!this.mes || this.decision !== 'none') return;
		this.decision = choice;
		const t = this.mes.t;
		const last = this.mes.fas[this.mes.fas.length - 1];
		if (choice === 'overtime') {
			const extra = Math.max(15, Math.ceil((this.overrun + 5) / 15) * 15);
			this.overtime = extra;
			this.mes.shiftEnd = SHIFT_MIN + extra;
			this.confirm(
				{ fa: last.id, orderId: last.orderId, type: 'Maßnahme', good: 0, scrap: 0, text: `Überstunden +${extra} min genehmigt` },
				t
			);
			this.send({
				from: 'MES',
				to: 'ERP',
				kind: 'ist',
				title: `Maßnahme: Überstunden +${extra} min (Personalzeit)`,
				detail: 'Alle Aufträge von Tag 1 werden heute fertig – Liefertermine halten.',
				protocol: 'ISA-95 / B2MML (Personnel)'
			});
		} else {
			this.confirm(
				{ fa: last.id, orderId: last.orderId, type: 'Maßnahme', good: 0, scrap: 0, text: 'Restmenge wird auf Tag 2 verschoben' },
				t
			);
			this.send({
				from: 'MES',
				to: 'ERP',
				kind: 'ist',
				title: `Maßnahme: Restmenge ${last.id} → Tag 2`,
				detail: `Kundenauftrag ${last.orderId} (Liefertermin Tag ${last.due}) ist gefährdet.`,
				protocol: 'ISA-95 / B2MML ProductionPerformance'
			});
			this.send(
				{
					from: 'ERP',
					to: 'APS',
					kind: 'alarm',
					title: `Restmenge ${last.orderId} zur Neuplanung`,
					protocol: 'CIF (Core Interface)'
				},
				500
			);
		}
	}

	private onShiftEnd() {
		if (!this.mes || this.replan) return;
		const st = this.mes;
		const t = st.t;
		const open = st.fas.filter((f) => f.status !== 'fertig');
		this.confirm(
			{
				fa: '—',
				orderId: '—',
				type: 'Schichtende',
				good: st.fas.reduce((s, f) => s + f.done[2], 0),
				scrap: st.fas.reduce((s, f) => s + f.scrap, 0),
				text: open.length ? `Schichtabschluss, offen: ${open.map((f) => f.id).join(', ')}` : 'Schichtabschluss, alle Aufträge fertig'
			},
			t
		);
		this.send({
			from: 'MES',
			to: 'ERP',
			kind: 'ist',
			title: `Schichtabschluss ${fmtClock(t)}: ${st.fas.reduce((s, f) => s + f.done[2], 0)} Fahrräder gut`,
			detail: open.length ? `Offen: ${open.map((f) => f.id).join(', ')}` : 'Alle Fertigungsaufträge abgeschlossen.',
			protocol: 'ISA-95 / B2MML ProductionPerformance'
		});
		this.send(
			{
				from: 'ERP',
				to: 'APS',
				kind: 'ist',
				title: 'Ist-Daten Tag 1 (Bestände, Rückstände, Kapazität)',
				protocol: 'CIF (Core Interface)'
			},
			500
		);

		// Neuplanung Tag 2–5 mit Ist-Daten
		if (!this.apsPlan) return;
		const jobs: Job[] = this.apsPlan.byDay.slice(1).flatMap((slots) => slots.map((s) => s.job));
		let rem: Job | null = null;
		for (const f of open) {
			const notPainted = f.qty - f.done[1] - f.scrap;
			if (notPainted > 0) {
				rem = {
					id: `${f.jobId}-R`,
					orderId: f.orderId,
					customer: f.customer,
					product: f.product,
					color: f.color,
					qty: notPainted,
					due: f.due
				};
				jobs.unshift(rem);
			}
		}
		this.remainder = rem;
		this.replan = optimize(jobs, { minDay: jobs.map(() => 2) });
		const late = this.replan.bestCost.late;
		this.send(
			{
				from: 'APS',
				to: 'ERP',
				kind: 'plan',
				title: `Neuplanung Tag 2–5: ${late ? `${late} ${late === 1 ? 'Auftrag' : 'Aufträge'} verspätet` : 'alle Termine halten'}`,
				detail: rem ? `Restmenge ${rem.qty}× ${rem.orderId} eingeplant.` : 'Keine Restmengen.',
				protocol: 'CIF (Core Interface)'
			},
			1100
		);
	}

	// =====================================================================
	// Alert-Monitor des APS
	// =====================================================================
	private computeAlerts(): Alert[] {
		const list: Alert[] = [];
		const ep = this.erpPlan;
		const optimized = !!this.apsPlan;
		for (const d of ep.overloadDays) {
			list.push({
				id: `ov-${d}`,
				severity: 'hoch',
				text: `Lackieranlage Tag ${d}: Auslastung ${Math.round((ep.loads[d - 1] / 450) * 100)} % (ERP-Plan, unbegrenzte Kapazität)`,
				resolved: optimized,
				source: 'PP/DS'
			});
		}
		for (const row of this.material) {
			for (const s of row.shortFor) {
				list.push({
					id: `mat-${row.id}-${s.orderId}`,
					severity: 'hoch',
					text: `Fehlteil ${row.name}: ${s.qty} Stk für ${s.orderId} (Tag ${s.due}), Wiederbeschaffung ${row.wbz} Tage`,
					resolved: this.atpDone && !this.apsMaterial.some((r) => r.id === row.id && r.shortFor.length > 0),
					source: 'SNP'
				});
			}
		}
		if (this.newOrderEntered) {
			list.push({
				id: 'atp-new',
				severity: 'mittel',
				text: `Liefertermin ${NEW_ID} (Tag 3) ohne Kapazitäts-/Materialprüfung zugesagt`,
				resolved: this.atpDone,
				source: 'Global ATP'
			});
		}
		const dist = this.mes?.disturbances ?? [];
		for (const d of dist) {
			list.push({
				id: `dist-${d.code}-${d.at}`,
				severity: 'hoch',
				text: `Störung ${d.code} ${STAGES.find((s) => s.id === d.machine)!.name} um ${fmtClock(d.at)} – ${d.cause}`,
				resolved: this.decision !== 'none' || !!this.replan,
				source: 'MES'
			});
		}
		if (this.replan) {
			for (const slot of this.replan.best.byDay.flat().filter((s) => s.late)) {
				const rem = slot.job.id.endsWith('-R');
				list.push({
					id: `late-${slot.job.id}`,
					severity: 'hoch',
					text: `${rem ? `Restmenge ${slot.job.qty}× ` : ''}${slot.job.orderId} (${slot.job.customer}) verspätet: Tag ${slot.day} statt Tag ${slot.job.due} – Kunde informieren`,
					resolved: false,
					source: 'PP/DS'
				});
			}
		}
		return list.sort((a, b) => Number(a.resolved) - Number(b.resolved));
	}

	// =====================================================================
	reset() {
		this.runId++;
		this.pause();
		this.tab = 'start';
		this.step = 0;
		this.tourOpen = true;
		this.messages = [];
		this.selectedMsg = null;
		this.signals = 0;
		this.orders = structuredClone(BACKLOG);
		this.orderFormOpen = false;
		this.newOrderEntered = false;
		this.mrpStage = 0;
		this.atpStep = -1;
		this.atpDone = false;
		this.search = null;
		this.optimizing = false;
		this.transferred = false;
		this.released = false;
		this.confirmations = [];
		this.mes = null;
		this.soll = [];
		this.sollFaEnd = {};
		this.sollEnd = 0;
		this.prognosis = null;
		this.decision = 'none';
		this.overtime = 0;
		this.erpLastUpdate = null;
		this.alarmKnownAt = null;
		this.rand = makeRand(7);
		this.acc = 0;
		this.replan = null;
		this.remainder = null;
	}
}

export const demo = new Demo();
export type { Plan };
