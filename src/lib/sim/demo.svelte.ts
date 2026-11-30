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

export const NEW_ID = NEW_ORDER.id;
export const APS_NEW_QTY = 20;

/**
 * Sekundärbedarf Akku, wenn Hamburg nur noch APS_NEW_QTY E-Bikes selbst fertigt
 * (Stücklistenauflösung über alle Aufträge der Woche, nach Liefertermin).
 */
export const APS_AKKU = materialCheck(
	jobsFromOrders([...BACKLOG, { ...NEW_ORDER, qty: APS_NEW_QTY }]),
	COMPONENTS
).find((r) => r.id === 'M-350')!;
export const AKKU_SUPPLY_DAY = 2;

/**
 * Knoten, die das APS im Netzwerk anfragt – in der Reihenfolge des Fallbeispiels
 * (Wannenwetsch, Kap. 15.5): 0–2 Global ATP über Werke und Lager, 3 Lieferant für den
 * Sekundärbedarf, 4–5 Rückmeldung aus der PP/DS-Feinplanung und Zusage.
 */
export const ATP_STEPS = [
	{ node: 'plant-hh', title: 'Werk Hamburg', text: '0 Stk auf Lager', qty: 0, day: null },
	{ node: 'dc', title: 'Zentrallager Kassel', text: '30 Stk → Lieferung Tag 2', qty: 30, day: 2 },
	{ node: 'plant-l', title: 'Werk Leipzig', text: '10 Stk → Lieferung Tag 3', qty: 10, day: 3 },
	{
		node: 'sup-akku',
		title: 'Lieferant AkkuTec',
		text: `sagt ${APS_AKKU.net} Akkus bis Tag ${AKKU_SUPPLY_DAY} zu (laut ERP-Stammdaten erst Tag ${1 + APS_AKKU.wbz})`,
		qty: APS_AKKU.net,
		day: AKKU_SUPPLY_DAY
	},
	{ node: 'plant-hh', title: 'Werk Hamburg', text: `fertigt ${APS_NEW_QTY} Stk (Termin aus PP/DS)`, qty: APS_NEW_QTY, day: 3 },
	{ node: 'cust', title: 'Ergebnis', text: 'Liefertermin bestätigt ✓', qty: 60, day: 3 }
] as const;

const APS_PHASES = ['idle', 'atp', 'bom', 'ppds', 'confirm', 'done'] as const;
/** idle → ① Global ATP → ② Stücklistenauflösung → ③ PP/DS-Feinplanung → ④ Zusage → fertig */
export type ApsPhase = (typeof APS_PHASES)[number];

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
	newOrderEntered = $state(false);
	mrpStage = $state(0);

	// ---------------- APS
	apsPhase = $state<ApsPhase>('idle');
	/** zuletzt erreichter Schritt in ATP_STEPS (-1 = noch keiner) */
	atpStep = $state(-1);
	/** Knoten atpStep wird gerade angefragt (Hervorhebung in der Netzwerkkarte) */
	atpActive = $state(false);
	/** Bestände im Netzwerk geprüft: Hamburg fertigt nur noch APS_NEW_QTY Stück */
	atpDone = $derived(APS_PHASES.indexOf(this.apsPhase) >= APS_PHASES.indexOf('bom'));
	/** Liefertermin vom APS bestätigt – erst nach der PP/DS-Feinplanung */
	confirmed = $derived(this.apsPhase === 'done');
	search = $state.raw<SearchProgress | null>(null);
	optimizing = $state(false);
	transferred = $state(false);

	// ---------------- ERP Fertigung
	released = $state(false);
	confirmations = $state<Confirmation[]>([]);

	// ---------------- MES
	mes = $state<MesState | null>(null);
	running = $state(false);
	speed = $state(12);
	soll = $state.raw<Segment[][]>([]);
	sollFaEnd = $state.raw<Record<string, number>>({});
	sollEnd = $state(0);
	prognosis = $state.raw<ReturnType<typeof forecast> | null>(null);
	decision = $state<'none' | 'overtime' | 'defer'>('none');
	overtime = $state(0);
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
	/** Einplanung des neuen Auftrags im optimierten Plan */
	newSlot = $derived(this.apsPlan?.byDay.flat().find((s) => s.job.orderId === NEW_ID) ?? null);
	/** Liefertermin, den das APS nach der Feinplanung zusagen kann */
	promisedDay = $derived(this.newSlot ? Math.max(NEW_ORDER.due, this.newSlot.day) : null);
	material = $derived(materialCheck(this.erpJobs, COMPONENTS));
	/** Stücklistenauflösung im APS (mit der reduzierten Eigenfertigung) */
	apsMaterial = $derived(materialCheck(this.apsJobs, COMPONENTS));
	clock = $derived(this.mes ? fmtClock(this.mes.t) : null);
	newOrder = $derived(this.orders.find((o) => o.id === NEW_ID) ?? null);
	activeDisturbance = $derived(
		this.mes?.machines.find((m) => m.downRemaining > 0) ? this.mes.disturbances[this.mes.disturbances.length - 1] : null
	);
	overrun = $derived(this.prognosis ? Math.max(0, Math.round(this.prognosis.end - SHIFT_MIN)) : 0);
	/** APS-Planung läuft gerade (Netzwerkprüfung oder Optimierung) */
	apsBusy = $derived(this.apsPhase !== 'idle' && this.apsPhase !== 'done');
	mrpBusy = $derived(this.mrpStage > 0 && this.mrpStage < 5);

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

	/** Ein Klick: Auftrag ins ERP übernehmen und gleich den MRP-Lauf starten */
	async receiveOrder() {
		if (this.newOrderEntered) return;
		const run = this.runId;
		this.enterOrder();
		await sleep(900);
		if (run !== this.runId) return;
		await this.runMrp();
	}

	async runMrp() {
		if (this.mrpStage > 0 && this.mrpStage < 5) return;
		const run = this.runId;
		for (let s = 1; s <= 5; s++) {
			this.mrpStage = s;
			await sleep(s === 5 ? 0 : 600);
			if (run !== this.runId) return;
		}
	}

	// =====================================================================
	// APS
	// =====================================================================
	/** Einen Knoten im Netzwerk anfragen; false, wenn inzwischen „Reset“ gedrückt wurde */
	private async ask(step: number, run: number, ms = 1000) {
		this.atpStep = step;
		this.atpActive = true;
		await sleep(ms);
		if (run !== this.runId) return false;
		this.atpActive = false;
		return true;
	}

	/**
	 * Ein Klick: Ablauf wie im Fallbeispiel (Wannenwetsch, Kap. 15.5)
	 * ① Global ATP über Werke und Lager → ② Stücklistenauflösung (Sekundärbedarf, Lieferant)
	 * → ③ PP/DS-Feinplanung im Leitstand → ④ realistischer Termin an Global ATP, Zusage ans ERP
	 */
	async runAps() {
		if (!this.newOrderEntered || this.apsPhase !== 'idle') return;
		const run = this.runId;
		const alive = () => run === this.runId;

		// ① Global ATP: alle Lokationen der Lieferkette
		this.apsPhase = 'atp';
		this.send({
			from: 'APS',
			to: 'SC',
			kind: 'info',
			title: 'Global ATP: Abfrage bei Werken und Lager',
			detail: 'Das APS prüft nach hinterlegten Regeln alle Lokationen der Lieferkette: eigene Werke und das Zentrallager.',
			protocol: 'APS-Netzwerkmodell',
			payload: P.atpQuery()
		});
		for (const i of [0, 1, 2]) if (!(await this.ask(i, run))) return;
		this.send({
			from: 'SC',
			to: 'APS',
			kind: 'ist',
			title: `Kassel 30 · Leipzig 10 · Hamburg 0 → ${APS_NEW_QTY} Stk Eigenfertigung`,
			detail: `40 E-Bikes kommen aus dem Netzwerk. Die restlichen ${APS_NEW_QTY} muss Hamburg selbst fertigen.`,
			protocol: 'APS-Netzwerkmodell'
		});
		await sleep(700);
		if (!alive()) return;

		// ② Stücklistenauflösung: Primär- und Sekundärbedarfe, Lieferant fragen
		this.apsPhase = 'bom';
		await sleep(1800);
		if (!alive()) return;
		if (APS_AKKU.net > 0) {
			const need = APS_AKKU.shortFor[0];
			this.send({
				from: 'APS',
				to: 'SC',
				kind: 'info',
				title: `Anfrage an AkkuTec: ${APS_AKKU.net} Akkus`,
				detail: `Sekundärbedarf aus der Stücklistenauflösung, gebraucht für ${need.orderId} (Tag ${need.due}).`,
				protocol: 'Lieferantenportal (Collaboration)',
				payload: P.supplierRequest(APS_AKKU.net, need.due)
			});
			if (!(await this.ask(3, run, 1300))) return;
			this.send({
				from: 'SC',
				to: 'APS',
				kind: 'ist',
				title: `AkkuTec: ${APS_AKKU.net} Akkus bis Tag ${AKKU_SUPPLY_DAY} zugesagt`,
				detail: 'Die Lieferzusage kommt direkt vom Geschäftspartner – nicht aus den eigenen Stammdaten.',
				protocol: 'Lieferantenportal (Collaboration)'
			});
			await sleep(700);
			if (!alive()) return;
		}

		// ③ PP/DS: Kapazitätsfeinplanung im Elektronischen Leitstand
		this.apsPhase = 'ppds';
		await this.runOptimization();
		if (!alive()) return;
		await sleep(600);
		if (!alive()) return;

		// ④ realistischer Termin aus PP/DS → Global ATP → Zusage ans ERP
		this.apsPhase = 'confirm';
		if (!(await this.ask(4, run))) return;
		if (!(await this.ask(5, run))) return;
		const slot = this.newSlot;
		if (slot) {
			this.send({
				from: 'APS',
				to: 'ERP',
				kind: 'plan',
				title: `Liefertermin ${NEW_ID} bestätigt: Tag ${this.promisedDay}`,
				detail: `30 Stk Kassel + 10 Stk Leipzig + ${APS_NEW_QTY} Stk Hamburg. Der Termin für Hamburg kommt aus der PP/DS-Feinplanung (Lackierung an Tag ${slot.day}).`,
				protocol: 'CIF (Core Interface)'
			});
		}
		this.apsPhase = 'done';
	}

	/** Ein Klick: Plan APS -> ERP übergeben und Tag 1 ERP -> MES freigeben */
	async handover() {
		if (!this.apsPlan || !this.confirmed || this.released) return;
		const run = this.runId;
		this.transferPlan();
		await sleep(1200);
		if (run !== this.runId) return;
		this.releaseDay1();
		await sleep(1400);
		if (run !== this.runId) return;
		this.goto('mes');
	}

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
			detail: 'Termine und Reihenfolge der Lackieranlage für Tag 1–5. Im ERP werden daraus Planaufträge, Bedarfe und Termine bleiben mit dem APS synchron.',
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
		this.newOrderEntered = false;
		this.mrpStage = 0;
		this.apsPhase = 'idle';
		this.atpStep = -1;
		this.atpActive = false;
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
		this.rand = makeRand(7);
		this.acc = 0;
		this.replan = null;
		this.remainder = null;
	}
}

export const demo = new Demo();
export type { Plan };
