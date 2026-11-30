<script lang="ts">
	import Kpi from '#lib/components/Kpi.svelte';
	import { DAY_CAP, SHIFT_MIN, fmtClock } from '#lib/sim/data.ts';
	import { demo, type NodeId } from '#lib/sim/demo.svelte.ts';

	let erp = $derived(demo.erpPlan);
	let aps = $derived(demo.apsPlan);
	const risk = (p: typeof erp) => p.byDay.flat().filter((s) => s.end > DAY_CAP || s.late).length;
	let dist = $derived(demo.mes?.disturbances[0] ?? null);

	const IF: { from: NodeId; to: NodeId; dir: string; what: string; std: string }[] = [
		{ from: 'KUNDE', to: 'ERP', dir: '→', what: 'Kundenauftrag', std: 'EDI (EDIFACT ORDERS)' },
		{ from: 'ERP', to: 'APS', dir: '↑', what: 'Aufträge, Stamm- & Bewegungsdaten, Ist-Daten', std: 'CIF / Integrationsschnittstelle' },
		{ from: 'APS', to: 'ERP', dir: '↓', what: 'Liefertermine, optimierte Planaufträge', std: 'CIF / Integrationsschnittstelle' },
		{ from: 'ERP', to: 'MES', dir: '↓', what: 'Fertigungsaufträge (Soll)', std: 'ISA-95 / B2MML ProductionSchedule' },
		{ from: 'MES', to: 'SPS', dir: '↓', what: 'Programme, Rezepte, Sollmengen', std: 'OPC UA (Write)' },
		{ from: 'FELD', to: 'MES', dir: '↑', what: 'Prüfergebnisse, Messwerte', std: 'Sensor → SPS → OPC UA' },
		{ from: 'SCADA', to: 'MES', dir: '↑', what: 'Alarme, Zustände', std: 'OPC UA (Subscription)' },
		{ from: 'MES', to: 'ERP', dir: '↑', what: 'Rückmeldungen: Mengen, Zeiten, Ausschuss, Störungen', std: 'ISA-95 / B2MML ProductionPerformance' }
	];
	const count = (f: NodeId, t: NodeId) => demo.messages.filter((m) => m.from === f && m.to === t).length;
	let toErp = $derived(demo.messages.filter((m) => m.from === 'MES' && m.to === 'ERP').length);
</script>

<div class="fazit">
	<section class="card">
		<h3>1 · APS erweitert die ERP-Planung</h3>
		<div class="kpis">
			<Kpi label="Rüstzeit / Woche" before={erp.setupTotal} after={aps?.setupTotal ?? null} unit=" min" />
			<Kpi label="Max. Auslastung Engpass" before={erp.maxLoadPct} after={aps?.maxLoadPct ?? null} unit=" %" />
			<Kpi label="Gefährdete Liefertermine" before={risk(erp)} after={aps ? risk(aps) : null} />
			<Kpi label="Eigenfertigung KA-4720" before={60} after={demo.atpDone ? 20 : null} unit=" Stk" />
		</div>
		<ul>
			<li>
				<b>Unternehmensübergreifend:</b> Global ATP bezieht den Lieferanten AkkuTec direkt ein (Zusage Tag 2 statt Stammdaten-WBZ 5 Tage)
				und sieht zusätzlich Zentrallager und Schwesterwerk – das ERP nur das eigene Lager.
			</li>
			<li><b>Optimierend:</b> Termine, begrenzte Kapazität und Rüstzeiten werden simultan statt sukzessiv geplant.</li>
			<li><b>Ergänzung, kein Ersatz:</b> Das Ergebnis geht über die Schnittstelle zurück ins ERP, das führend bleibt.</li>
		</ul>
	</section>

	<section class="card">
		<h3>2 · MES schließt die Lücke zur Fertigung</h3>
		<div class="kpis">
			<div class="big">
				<span class="k">Störung im ERP bekannt</span>
				<span class="v good">{dist ? '< 1 s' : '—'}</span>
				<span class="s">mit MES</span>
			</div>
			<div class="big">
				<span class="k">Störung im ERP bekannt</span>
				<span class="v bad">{dist ? `≈ ${Math.round((SHIFT_MIN - dist.at) / 60 + 18)} h` : '—'}</span>
				<span class="s">ohne MES (Schichtzettel{dist ? `, Störung um ${fmtClock(dist.at)}` : ''})</span>
			</div>
			<div class="big">
				<span class="k">Verdichtung</span>
				<span class="v">{demo.signals.toLocaleString('de-DE')} → {toErp}</span>
				<span class="s">Maschinensignale → Meldungen ans ERP</span>
			</div>
		</div>
		<ul>
			<li><b>Feinsteuerung:</b> Programme und Rezepte gehen minutengenau an die Steuerungen.</li>
			<li><b>Soll-Ist-Abgleich:</b> Prognose und Maßnahmen (Überstunden / Verschieben), solange noch Zeit zum Reagieren ist.</li>
			<li><b>Regelkreis:</b> Ist-Daten fließen über das ERP zurück ins APS, das mit der Realität weiterplant.</li>
		</ul>
	</section>

	<section class="card">
		<h3>3 · IT-Anbindung: Wer schickt wem was?</h3>
		<div class="scroll-x">
			<table class="iftable">
				<thead>
					<tr><th>Von → An</th><th>Richtung</th><th>Inhalt</th><th>Standard (Beispiel)</th><th class="num">Anzahl</th></tr>
				</thead>
				<tbody>
					{#each IF as r (r.from + r.to)}
						<tr>
							<td><b>{r.from === 'FELD' ? 'Feld/SPS' : r.from === 'SCADA' ? 'SCADA' : r.from}</b> → <b>{r.to}</b></td>
							<td class="dir" class:down={r.dir === '↓'} class:up={r.dir === '↑'}>{r.dir === '↓' ? '↓ Plandaten' : r.dir === '↑' ? '↑ Ist-Daten' : '→ Auftrag'}</td>
							<td>{r.what}</td>
							<td class="mono small">{r.std}</td>
							<td class="num">{count(r.from, r.to)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<p class="small muted" style="margin: 0.6rem 0 0">
			Merksatz: <b style="color: var(--plan)">Plandaten fließen nach unten</b> (vom Netzwerk über ERP und MES bis zur Maschine),
			<b style="color: var(--ist)">Ist-Daten fließen nach oben</b> – und werden auf jeder Ebene verdichtet und zeitlich gröber.
		</p>
	</section>

	<div class="row">
		<button onclick={() => demo.reset()}>↺ Demo zurücksetzen</button>
		<span class="small muted">Tipp: Probier die andere Entscheidung bei der Störung aus oder lass eine Störung an der Montage passieren.</span>
	</div>
</div>

<style>
	.fazit {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}
	.kpis {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
		gap: 0.7rem;
		margin-bottom: 0.8rem;
	}
	ul {
		margin: 0;
		padding-left: 1.1rem;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		font-size: 0.92rem;
	}
	.big {
		background: #fff;
		border: 1px solid var(--line);
		border-radius: 10px;
		padding: 0.6rem 0.75rem;
		display: flex;
		flex-direction: column;
	}
	.big .k {
		font-size: 0.76rem;
		font-weight: 600;
		color: var(--muted);
		text-transform: uppercase;
		letter-spacing: 0.03em;
	}
	.big .v {
		font-size: 1.6rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}
	.big .v.good {
		color: var(--good);
	}
	.big .v.bad {
		color: var(--bad);
	}
	.big .s {
		font-size: 0.78rem;
		color: var(--muted);
	}
	.dir {
		font-weight: 700;
	}
	.iftable td {
		white-space: normal;
	}
	.dir.down {
		color: var(--plan);
	}
	.dir.up {
		color: var(--ist);
	}
</style>
