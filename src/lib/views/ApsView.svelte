<script lang="ts">
	import AppWindow from '#lib/components/AppWindow.svelte';
	import Planboard from '#lib/components/Planboard.svelte';
	import NetworkMap from '#lib/components/NetworkMap.svelte';
	import Kpi from '#lib/components/Kpi.svelte';
	import { DAY_CAP } from '#lib/sim/data.ts';
	import { ATP_STEPS, NEW_ID, demo } from '#lib/sim/demo.svelte.ts';

	const fmt = (n: number) => n.toLocaleString('de-DE');

	let erp = $derived(demo.erpPlan);
	let aps = $derived(demo.apsPlan);
	let boardPlan = $derived(demo.search?.best ?? demo.apsStartPlan);
	const risk = (p: typeof erp) => p.byDay.flat().filter((s) => s.end > DAY_CAP || s.late).length;
	let erpShort = $derived(demo.material.reduce((s, r) => s + r.shortFor.length, 0));
	let apsShort = $derived(demo.apsMaterial.reduce((s, r) => s + r.shortFor.length, 0));
	let openAlerts = $derived(demo.alerts.filter((a) => !a.resolved).length);
</script>

<AppWindow title="APS" subtitle="Supply Chain Cockpit · Global ATP · Produktions- und Feinplanung (PP/DS)" accent="var(--aps)">
	<div class="kpis">
		<Kpi label="Rüstzeit / Woche" before={erp.setupTotal} after={aps?.setupTotal ?? null} unit=" min" />
		<Kpi label="Max. Auslastung Lackierung" before={erp.maxLoadPct} after={aps?.maxLoadPct ?? null} unit=" %" />
		<Kpi label="Gefährdete Liefertermine" before={risk(erp)} after={aps ? risk(aps) : null} />
		<Kpi label="Fehlteile" before={erpShort} after={demo.atpDone ? apsShort : null} />
	</div>

	<!-- Alert-Monitor -->
	<section class="card">
		<h3>
			Alert-Monitor
			{#if openAlerts > 0}<span class="tag bad">{openAlerts} offen</span>{:else if demo.alerts.length}<span class="tag good">alles gelöst</span>{/if}
		</h3>
		{#if demo.alerts.length === 0}
			<p class="muted small">Keine Ausnahmesituationen. Das APS überwacht Termine, Material und Kapazitäten aller Planungskomponenten – sobald der MRP-Lauf im ERP Daten liefert, erscheinen hier Warnungen.</p>
		{:else}
			<ul class="alerts">
				{#each demo.alerts as a (a.id)}
					<li class:resolved={a.resolved} class={a.severity}>
						<span class="sev">{a.resolved ? '✓' : a.severity === 'hoch' ? '!' : 'i'}</span>
						<span class="txt">{a.text}</span>
						<span class="src">{a.source}</span>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<!-- Global ATP -->
	<section class="card">
		<h3>Global ATP – Verfügbarkeitsprüfung im Netzwerk <span class="tag">{NEW_ID} · 60× E-Bike schwarz · Wunsch Tag 3</span></h3>
		<NetworkMap />
		<div class="atp-row">
			<button
				class="primary"
				class:pulse={demo.newOrderEntered && demo.atpStep < 0}
				style="--accent: var(--aps)"
				disabled={!demo.newOrderEntered || demo.atpStep >= 0}
				onclick={() => demo.runAtp()}
			>
				{demo.atpDone ? '✓ Global ATP durchgeführt' : demo.atpStep >= 0 ? 'Prüfe Netzwerk …' : '▶ Global ATP starten'}
			</button>
			{#if !demo.newOrderEntered}
				<span class="small muted">Erst muss im ERP der neue Kundenauftrag {NEW_ID} erfasst werden.</span>
			{/if}
		</div>
		{#if demo.atpStep >= 0}
			<ol class="steps">
				{#each ATP_STEPS as s, i (i)}
					<li class:on={i <= demo.atpStep || demo.atpDone} class:cur={i === demo.atpStep && !demo.atpDone} class:final={i === ATP_STEPS.length - 1}>
						<b>{s.title}:</b>
						{s.text}
					</li>
				{/each}
			</ol>
			{#if demo.atpDone}
				<div class="callout good">
					<b>Realistische Zusage, unternehmensübergreifend geprüft:</b> Nur noch 20 statt 60 Stück müssen in Hamburg gefertigt werden –
					das entlastet die Lackieranlage. Die fehlenden Akkus sagt der Lieferant AkkuTec direkt über das Portal für Tag 2 zu. Das ERP sah nur
					den eigenen Lagerbestand (0 Stk) und die Stammdaten-Wiederbeschaffungszeit (5 Tage).
					{#if demo.ctpFeasible}<br /><span class="small">Capable-to-Promise gegen begrenzte Kapazität gerechnet: termingerecht machbar ✓</span>{/if}
				</div>
			{/if}
		{/if}
	</section>

	<!-- PP/DS -->
	<section class="card">
		<h3>PP/DS – Planungstafel Lackieranlage (Engpass) <span class="tag">begrenzte Kapazität · 450 min/Tag</span></h3>
		<div class="opt-row">
			<button
				class="primary"
				class:pulse={demo.atpDone && !demo.search}
				style="--accent: var(--aps)"
				disabled={!demo.atpDone || demo.optimizing || !!demo.search?.done}
				onclick={() => demo.runOptimization()}
			>
				{demo.search?.done ? '✓ Optimiert' : demo.optimizing ? 'Optimiere …' : '⚙ Optimieren'}
			</button>
			{#if !demo.atpDone}
				<span class="small muted">Zuerst Global ATP ausführen – sonst plant das APS noch mit 60 statt 20 Stück Eigenfertigung.</span>
			{:else if demo.search}
				<div class="solver" class:done={demo.search.done}>
					<span>Lösungsraum: <b>{fmt(demo.search.spaceSize)}</b> mögliche Tageszuordnungen</span>
					<span>Branch &amp; Bound: <b>{fmt(demo.search.nodes)}</b> Knoten untersucht, <b>{fmt(demo.search.evaluated)}</b> vollständige Pläne bewertet</span>
					<span>{demo.search.done ? 'Optimum gefunden und bewiesen ✓' : 'suche …'}</span>
				</div>
			{/if}
		</div>
		<div class="board-head small">
			{#if demo.search?.done}
				<b style="color: var(--aps)">Optimierter APS-Plan</b> – innerhalb jedes Tages von hell nach dunkel, Kapazität eingehalten.
			{:else if demo.search}
				<b>Optimierung läuft …</b>
			{:else}
				<b>Ausgangsplan aus dem ERP</b> (per Schnittstelle übernommen){demo.atpDone ? ', KA-4720 nach Global ATP mit 20 Stk' : ''}
			{/if}
		</div>
		<Planboard plan={boardPlan} highlight={demo.search?.done ? null : NEW_ID} />
		{#if aps}
			<div class="callout good" style="margin-top: 0.7rem">
				<b>Simultan statt sukzessiv:</b> Termine, Kapazität und Rüstzeiten werden gemeinsam optimiert. Rüstzeit
				{erp.setupTotal} → {aps.setupTotal} min/Woche, keine Überlast, alle Liefertermine halten.
			</div>
			<div class="row" style="margin-top: 0.7rem">
				<button
					class="primary"
					class:pulse={!demo.transferred}
					style="--accent: var(--aps)"
					disabled={demo.transferred}
					onclick={() => demo.transferPlan()}
				>
					{demo.transferred ? '✓ Plan an ERP übertragen' : '⇄ Plan an ERP übertragen'}
				</button>
				{#if demo.transferred}
					<button onclick={() => demo.goto('erp')}>Zum ERP →</button>
				{/if}
			</div>
		{/if}
	</section>

	{#if demo.replan}
		<section class="card replan">
			<h3>Neuplanung mit Ist-Daten von Tag 1 <span class="tag">ausgelöst durch MES-Rückmeldung</span></h3>
			{#if demo.remainder}
				<div class="callout bad">
					Restmenge <b>{demo.remainder.qty}× {demo.remainder.orderId}</b> aus Tag 1 muss eingeplant werden. Die Tage 2 und 3 sind bereits voll – das APS
					sucht die beste Lösung:
					<b>{demo.replan.best.lateIds.length} {demo.replan.best.lateIds.length === 1 ? 'Auftrag' : 'Aufträge'} verspätet</b>
					({demo.replan.best.lateIds.join(', ')}). Vertrieb und
					Kunden werden sofort informiert.
				</div>
			{:else}
				<div class="callout good">Tag 1 wurde vollständig gefertigt – der Plan für Tag 2–5 bleibt gültig, alle Liefertermine halten.</div>
			{/if}
			<Planboard plan={demo.replan.best} doneDays={1} />
		</section>
	{/if}
</AppWindow>

<style>
	.kpis {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
		gap: 0.7rem;
	}
	.alerts {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
	}
	.alerts li {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		font-size: 0.86rem;
		padding: 0.35rem 0.55rem;
		border-radius: 7px;
		background: var(--bad-soft);
		border: 1px solid color-mix(in srgb, var(--bad) 25%, white);
		transition: all 0.4s;
	}
	.alerts li.mittel {
		background: var(--warn-soft);
		border-color: color-mix(in srgb, var(--warn) 25%, white);
	}
	.alerts li.resolved {
		background: #f8fafc;
		border-color: var(--line);
		color: var(--muted);
	}
	.alerts li.resolved .txt {
		text-decoration: line-through;
	}
	.sev {
		width: 1.4rem;
		height: 1.4rem;
		border-radius: 50%;
		display: grid;
		place-items: center;
		font-weight: 800;
		font-size: 0.8rem;
		color: #fff;
		background: var(--bad);
		flex-shrink: 0;
	}
	.mittel .sev {
		background: var(--warn);
	}
	.resolved .sev {
		background: var(--good);
	}
	.txt {
		flex: 1;
	}
	.src {
		font-size: 0.7rem;
		font-weight: 700;
		color: var(--aps);
		background: var(--aps-soft);
		border-radius: 4px;
		padding: 0.05rem 0.35rem;
	}
	.atp-row,
	.opt-row {
		display: flex;
		align-items: center;
		gap: 0.8rem;
		flex-wrap: wrap;
		margin: 0.6rem 0;
	}
	.steps {
		margin: 0.4rem 0 0.7rem;
		padding-left: 1.4rem;
		font-size: 0.88rem;
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
	}
	.steps li {
		opacity: 0.25;
		transition: opacity 0.4s;
	}
	.steps li.on {
		opacity: 1;
	}
	.steps li.cur {
		color: var(--aps);
	}
	.steps li.final.on {
		color: var(--good);
		font-weight: 600;
	}
	.solver {
		display: flex;
		flex-direction: column;
		font-size: 0.8rem;
		color: var(--ink-2);
		border-left: 3px solid var(--aps);
		padding-left: 0.6rem;
	}
	.solver.done span:last-child {
		color: var(--good);
		font-weight: 700;
	}
	.board-head {
		margin: 0.4rem 0 0.5rem;
		color: var(--ink-2);
	}
	.replan {
		border: 2px solid var(--aps);
	}
	.replan .callout {
		margin-bottom: 0.7rem;
	}
</style>
