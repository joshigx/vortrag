<script lang="ts">
	import { untrack } from 'svelte';
	import AppWindow from '#lib/components/AppWindow.svelte';
	import Planboard from '#lib/components/Planboard.svelte';
	import NetworkMap from '#lib/components/NetworkMap.svelte';
	import Kpi from '#lib/components/Kpi.svelte';
	import { DAY_CAP } from '#lib/sim/data.ts';
	import { ATP_STEPS, NEW_ID, demo } from '#lib/sim/demo.svelte.ts';

	let erp = $derived(demo.erpPlan);
	let aps = $derived(demo.apsPlan);
	let boardPlan = $derived(demo.search?.best ?? demo.apsStartPlan);
	const risk = (p: typeof erp) => p.byDay.flat().filter((s) => s.end > DAY_CAP || s.late).length;
	let atp = $derived(demo.atpStep >= 0 && !demo.atpDone ? ATP_STEPS[demo.atpStep] : null);

	// Während der Animation automatisch zum gerade aktiven Bereich scrollen
	let netEl = $state<HTMLElement>();
	let boardEl = $state<HTMLElement>();
	const show = (el?: HTMLElement) => untrack(() => el?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
	$effect(() => {
		if (demo.atpStep === 0) show(netEl);
	});
	$effect(() => {
		if (demo.optimizing) show(boardEl);
	});
</script>

<AppWindow title="APS" subtitle="Planung im ganzen Netzwerk · optimiert gegen die echte Kapazität" accent="var(--aps)">
	<div class="actions">
		{#if !demo.newOrderEntered}
			<span>Erst muss im ERP der neue Auftrag {NEW_ID} übernommen werden.</span>
			<button onclick={() => demo.goto('erp')}>Zum ERP →</button>
		{:else if demo.atpStep < 0}
			<span>Das APS übernimmt den Auftrag und den ERP-Plan und plant beides neu.</span>
			<button class="primary pulse big" style="--accent: var(--aps)" onclick={() => demo.runAps()}>▶ Mit APS planen</button>
		{:else if demo.apsBusy}
			<span class="busy">{demo.atpDone ? '② Optimiere Kapazität und Reihenfolge …' : '① Prüfe das Netzwerk …'}</span>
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
		<h3>① Netzwerk prüfen <span class="tag">Global ATP · unternehmensübergreifend</span></h3>
		<NetworkMap />
		{#if atp}
			<p class="status"><b>{atp.title}:</b> {atp.text}</p>
		{:else if demo.atpDone}
			<p class="callout good">
				<b>60 E-Bikes zum Wunschtermin Tag 3:</b> 30 aus Kassel, 10 aus Leipzig, nur 20 werden in Hamburg gefertigt. Die fehlenden
				Akkus sagt der Lieferant AkkuTec direkt für Tag 2 zu – das ERP kannte nur das eigene Lager.
			</p>
		{:else}
			<p class="status muted">Das APS sieht eigene Werke und Lager – und Geschäftspartner wie den Akku-Lieferanten.</p>
		{/if}
	</section>

	<section class="card" bind:this={boardEl}>
		<h3>② Kapazität &amp; Reihenfolge optimieren <span class="tag">PP/DS · Lackieranlage</span></h3>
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
	.replan {
		border: 2px solid var(--aps);
	}
	.replan .callout {
		margin-bottom: 0.7rem;
	}
</style>
