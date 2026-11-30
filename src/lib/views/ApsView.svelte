<script lang="ts">
	import { untrack } from 'svelte';
	import AppWindow from '#lib/components/AppWindow.svelte';
	import Planboard from '#lib/components/Planboard.svelte';
	import NetworkMap from '#lib/components/NetworkMap.svelte';
	import Kpi from '#lib/components/Kpi.svelte';
	import { COMPONENTS, DAY_CAP, NEW_ORDER, PRODUCTS } from '#lib/sim/data.ts';
	import { AKKU_SUPPLY_DAY, APS_AKKU, APS_NEW_QTY, ATP_STEPS, NEW_ID, demo } from '#lib/sim/demo.svelte.ts';

	let erp = $derived(demo.erpPlan);
	let aps = $derived(demo.apsPlan);
	let boardPlan = $derived(demo.search?.best ?? demo.apsStartPlan);
	const risk = (p: typeof erp) => p.byDay.flat().filter((s) => s.end > DAY_CAP || s.late).length;
	const phaseIdx = (p: typeof demo.apsPhase) => ['idle', 'atp', 'bom', 'ppds', 'confirm', 'done'].indexOf(p);
	let phase = $derived(phaseIdx(demo.apsPhase));
	let atp = $derived(demo.apsPhase === 'atp' && demo.atpStep >= 0 ? ATP_STEPS[demo.atpStep] : null);
	let usage = (id: string) => COMPONENTS.find((c) => c.id === id)?.usage[NEW_ORDER.product] ?? 0;
	let akkuNeed = APS_AKKU.shortFor[0];
	let supplierAnswered = $derived(demo.atpStep >= 3 && !(demo.atpStep === 3 && demo.atpActive));
	const BUSY = {
		atp: '① Global ATP: prüfe Werke und Lager …',
		bom: '② Löse die Bedarfe über die Stückliste auf …',
		ppds: '③ Feinplanung im Leitstand (PP/DS) …',
		confirm: '④ Melde den Termin an Global ATP …'
	} as Record<string, string>;

	// Während der Animation automatisch zum gerade aktiven Bereich scrollen
	let netEl = $state<HTMLElement>();
	let bomEl = $state<HTMLElement>();
	let boardEl = $state<HTMLElement>();
	let confirmEl = $state<HTMLElement>();
	const show = (el?: HTMLElement) => untrack(() => el?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
	$effect(() => {
		const p = demo.apsPhase;
		show(p === 'atp' ? netEl : p === 'bom' ? bomEl : p === 'ppds' ? boardEl : p === 'confirm' ? confirmEl : undefined);
	});
</script>

<AppWindow title="APS" subtitle="Planung im ganzen Netzwerk · optimiert gegen die echte Kapazität" accent="var(--aps)">
	<div class="actions">
		{#if !demo.newOrderEntered}
			<span>Erst muss im ERP der neue Auftrag {NEW_ID} übernommen werden.</span>
			<button onclick={() => demo.goto('erp')}>Zum ERP →</button>
		{:else if demo.apsPhase === 'idle'}
			<span>Das APS übernimmt den Auftrag und den ERP-Plan und plant beides neu.</span>
			<button class="primary pulse big" style="--accent: var(--aps)" onclick={() => demo.runAps()}>▶ Mit APS planen</button>
		{:else if demo.apsBusy}
			<span class="busy">{BUSY[demo.apsPhase]}</span>
		{:else if !demo.released}
			<span><b>Fertig geplant.</b> Jetzt geht der Plan zurück ins ERP und von dort an die Fertigung (MES).</span>
			<button class="primary pulse big" style="--accent: var(--aps)" onclick={() => demo.handover()} disabled={demo.transferred}>
				{demo.transferred ? 'Übergebe …' : 'Plan übergeben & freigeben →'}
			</button>
		{:else}
			<span class="ok">✓ Plan übergeben und für Montag freigegeben.</span>
			<button onclick={() => demo.goto('mes')}>Zum MES →</button>
		{/if}
	</div>

	<div class="kpis">
		<Kpi label="Rüstzeit pro Woche" before={erp.setupTotal} after={aps?.setupTotal ?? null} unit=" min" />
		<Kpi label="Höchste Auslastung" before={erp.maxLoadPct} after={aps?.maxLoadPct ?? null} unit=" %" />
		<Kpi label="Gefährdete Termine" before={risk(erp)} after={aps ? risk(aps) : null} />
	</div>

	<section class="card" bind:this={netEl}>
		<h3>① Netzwerk prüfen <span class="tag">Global ATP · Werke und Lager</span></h3>
		<NetworkMap />
		{#if atp}
			<p class="status"><b>{atp.title}:</b> {atp.text}</p>
		{:else if demo.atpDone}
			<p class="callout good">
				<b>40 von 60 E-Bikes kommen aus dem Netzwerk:</b> 30 aus Kassel, 10 aus Leipzig. Die restlichen {APS_NEW_QTY} fertigt Hamburg
				selbst – was dafür gebraucht wird, zeigt ②.
			</p>
		{:else}
			<p class="status muted">Global ATP prüft nach hinterlegten Regeln alle Lokationen der Lieferkette: eigene Werke und Lager.</p>
		{/if}
	</section>

	<section class="card" bind:this={bomEl}>
		<h3>② Bedarfe auflösen <span class="tag">Stücklistenauflösung · Sekundärbedarf</span></h3>
		{#if phase < phaseIdx('bom')}
			<p class="status muted">Nach der Netzwerkprüfung: Was braucht Hamburg für die eigene Fertigung?</p>
		{:else}
			<p class="status">
				<b>Primärbedarf:</b> {APS_NEW_QTY}× {PRODUCTS[NEW_ORDER.product].name} schwarz für die Eigenfertigung in Hamburg. Die Stückliste
				liefert die <b>Sekundärbedarfe</b>, geprüft gegen alle Aufträge der Woche.
			</p>
			<div class="scroll-x">
				<table>
					<thead>
						<tr>
							<th>Komponente</th>
							<th class="num">für {NEW_ID}</th>
							<th class="num">Bedarf Woche</th>
							<th class="num">Bestand</th>
							<th class="num">fehlt</th>
						</tr>
					</thead>
					<tbody>
						{#each demo.apsMaterial as m (m.id)}
							<tr>
								<td>{m.id} {m.name}</td>
								<td class="num">{usage(m.id) * APS_NEW_QTY}</td>
								<td class="num">{m.gross}</td>
								<td class="num">{m.stock}</td>
								<td class="num" class:short={m.net > 0}>{m.net > 0 ? m.net : '–'}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			{#if akkuNeed}
				<p class="callout bad">
					<b>{APS_AKKU.net} Akkus fehlen für {akkuNeed.orderId} (Tag {akkuNeed.due}):</b> Der neue Auftrag verbraucht Akkus aus dem Bestand.
					Nachschub käme laut ERP-Stammdaten erst an Tag {1 + APS_AKKU.wbz}.
				</p>
				{#if demo.atpStep === 3 && demo.atpActive}
					<p class="status busy">Anfrage beim Lieferanten AkkuTec …</p>
				{:else if supplierAnswered}
					<p class="callout good">
						<b>AkkuTec sagt {APS_AKKU.net} Akkus bis Tag {AKKU_SUPPLY_DAY} zu.</b> Die Zusage kommt direkt vom Lieferanten, nicht aus den
						eigenen Stammdaten.
					</p>
				{/if}
			{/if}
		{/if}
	</section>

	<section class="card" bind:this={boardEl}>
		<h3>③ Feinplanung im Elektronischen Leitstand <span class="tag">PP/DS · ELS · Lackieranlage</span></h3>
		<p class="small muted els">
			Der Leitstand zeigt die Kapazitätssituation, simuliert Auftragsreihenfolgen und probiert alternative Einlastungen.
		</p>
		<p class="status">
			{#if aps}
				<b style="color: var(--aps)">Optimierter Plan:</b> Jeden Tag von hell nach dunkel lackieren, keine Überlast.
			{:else if demo.search}
				<b>Optimierung läuft …</b>
			{:else}
				<b>Ausgangsplan aus dem ERP</b> – mit Überlast (rot schraffiert) und teuren Farbwechseln.
			{/if}
		</p>
		<Planboard plan={boardPlan} highlight={aps ? null : NEW_ID} />
		{#if aps}
			<p class="small muted solver">
				Exakte Optimierung (Branch &amp; Bound): {demo.search!.nodes} von {demo.search!.spaceSize.toLocaleString('de-DE')} möglichen Plänen
				mussten genauer untersucht werden.
			</p>
		{/if}
	</section>

	<section class="card" bind:this={confirmEl}>
		<h3>④ Termin bestätigen <span class="tag">PP/DS → Global ATP → ERP</span></h3>
		{#if phase < phaseIdx('confirm')}
			<p class="status muted">
				Erst wenn die Feinplanung steht, gibt PP/DS den realistischen Termin an Global ATP. Dann geht die Zusage ans ERP.
			</p>
		{:else}
			<div class="flow">
				<span class="step" class:on={demo.atpStep >= 4} class:cur={demo.atpStep === 4 && demo.atpActive}>
					<b>PP/DS</b>{APS_NEW_QTY} Stk Hamburg{demo.newSlot ? `, lackiert an Tag ${demo.newSlot.day}` : ''}
				</span>
				<span class="arr">→</span>
				<span class="step" class:on={demo.atpStep >= 5} class:cur={demo.atpStep === 5 && demo.atpActive}>
					<b>Global ATP</b>30 Kassel + 10 Leipzig + {APS_NEW_QTY} Hamburg = 60 Stk
				</span>
				<span class="arr">→</span>
				<span class="step" class:on={demo.confirmed}>
					<b>ERP</b>{demo.confirmed ? `Tag ${demo.promisedDay} bestätigt ✓` : 'Zusage …'}
				</span>
			</div>
			{#if demo.confirmed}
				<p class="callout good">
					<b>60 E-Bikes zum Wunschtermin Tag {demo.promisedDay} bestätigt.</b> Diesmal ist die Zusage geprüft: Bestände im Netzwerk, Material
					und Kapazität. Das ERP hatte vorher ungeprüft zugesagt.
				</p>
			{/if}
		{/if}
	</section>

	{#if demo.replan}
		<section class="card replan">
			<h3>Neuplanung mit den Ist-Daten von Montag</h3>
			{#if demo.remainder}
				<p class="callout bad">
					{demo.remainder.qty} Stück von {demo.remainder.orderId} sind am Montag liegen geblieben. Dienstag ist voll – das APS findet die
					beste Lösung, aber <b>{demo.replan.best.lateIds.length} {demo.replan.best.lateIds.length === 1 ? 'Auftrag wird' : 'Aufträge werden'} zu spät</b>
					geliefert ({demo.replan.best.lateIds.join(', ')}).
				</p>
			{:else}
				<p class="callout good">Montag wurde komplett gefertigt – der Plan für Dienstag bis Freitag bleibt gültig.</p>
			{/if}
			<Planboard plan={demo.replan.best} doneDays={1} />
		</section>
	{/if}
</AppWindow>

<style>
	.actions {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.8rem;
		flex-wrap: wrap;
		background: #fff;
		border: 1px solid color-mix(in srgb, var(--aps) 35%, white);
		border-radius: 10px;
		padding: 0.7rem 0.9rem;
		font-size: 0.95rem;
	}
	.actions .big {
		font-size: 1rem;
		padding: 0.6rem 1.1rem;
	}
	.busy {
		color: var(--aps);
		font-weight: 700;
	}
	.ok {
		color: var(--good);
		font-weight: 700;
	}
	.kpis {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
		gap: 0.7rem;
	}
	.status {
		margin: 0.4rem 0 0.5rem;
		font-size: 0.92rem;
	}
	.callout {
		margin: 0.4rem 0 0;
	}
	.solver {
		margin: 0.5rem 0 0;
	}
	.els {
		margin: -0.3rem 0 0.3rem;
	}
	table {
		margin: 0.2rem 0 0.6rem;
	}
	td.short {
		color: var(--bad);
		font-weight: 700;
	}
	.flow {
		display: flex;
		align-items: stretch;
		gap: 0.5rem;
		flex-wrap: wrap;
		margin: 0.3rem 0 0.2rem;
	}
	.flow .step {
		display: flex;
		flex-direction: column;
		border: 1.5px solid var(--line-2);
		border-radius: 8px;
		padding: 0.35rem 0.7rem;
		font-size: 0.86rem;
		color: var(--muted);
		background: #fff;
		transition: all 0.3s;
	}
	.flow .step b {
		font-size: 0.74rem;
		text-transform: uppercase;
		letter-spacing: 0.03em;
	}
	.flow .step.on {
		border-color: var(--aps);
		color: var(--ink);
	}
	.flow .step.on b {
		color: var(--aps);
	}
	.flow .step.cur {
		background: var(--aps-soft);
		box-shadow: 0 0 0 3px color-mix(in srgb, var(--aps) 25%, transparent);
	}
	.flow .arr {
		align-self: center;
		color: var(--muted);
	}
	.replan {
		border: 2px solid var(--aps);
	}
	.replan .callout {
		margin-bottom: 0.7rem;
	}
</style>
