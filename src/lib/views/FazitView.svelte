<script lang="ts">
	import Kpi from '#lib/components/Kpi.svelte';
	import { DAY_CAP, SHIFT_MIN, fmtClock } from '#lib/sim/data.ts';
	import { demo } from '#lib/sim/demo.svelte.ts';

	let erp = $derived(demo.erpPlan);
	let aps = $derived(demo.apsPlan);
	const risk = (p: typeof erp) => p.byDay.flat().filter((s) => s.end > DAY_CAP || s.late).length;
	let dist = $derived(demo.mes?.disturbances[0] ?? null);
	let toErp = $derived(demo.messages.filter((m) => m.from === 'MES' && m.to === 'ERP').length);

	const FLOWS = [
		{ dir: 'down', from: 'APS', to: 'ERP', what: 'optimierter Plan, Liefertermine', std: 'Schnittstelle (SAP: CIF)' },
		{ dir: 'down', from: 'ERP', to: 'MES', what: 'Fertigungsaufträge', std: 'ISA-95 / B2MML' },
		{ dir: 'down', from: 'MES', to: 'SPS', what: 'Programme, Farbrezepte', std: 'OPC UA' },
		{ dir: 'up', from: 'SPS', to: 'MES', what: 'Stückzahlen, Messwerte, Alarme', std: 'OPC UA' },
		{ dir: 'up', from: 'MES', to: 'ERP', what: 'Rückmeldungen, Störungen', std: 'ISA-95 / B2MML' },
		{ dir: 'up', from: 'ERP', to: 'APS', what: 'Ist-Stand für die Neuplanung', std: 'Schnittstelle (SAP: CIF)' }
	];
</script>

<div class="fazit">
	<section class="card">
		<h3><span class="dot" style="background: var(--aps)"></span> APS erweitert die Planung des ERP</h3>
		<div class="kpis">
			<Kpi label="Rüstzeit pro Woche" before={erp.setupTotal} after={aps?.setupTotal ?? null} unit=" min" />
			<Kpi label="Höchste Auslastung" before={erp.maxLoadPct} after={aps?.maxLoadPct ?? null} unit=" %" />
			<Kpi label="Gefährdete Termine" before={risk(erp)} after={aps ? risk(aps) : null} />
		</div>
		<p>Das APS plant <b>unternehmensübergreifend</b> (Lager, Werke, Lieferant) und <b>optimierend</b> gegen die echte Kapazität – das ERP bleibt das führende System.</p>
	</section>

	<section class="card">
		<h3><span class="dot" style="background: var(--mes)"></span> MES schließt die Lücke zur Fertigung</h3>
		<div class="kpis">
			<div class="big">
				<span class="k">Störung im ERP bekannt</span>
				<span class="v good">{dist ? 'sofort' : '—'}</span>
				<span class="s">mit MES</span>
			</div>
			<div class="big">
				<span class="k">Störung im ERP bekannt</span>
				<span class="v bad">{dist ? `nach ≈ ${Math.round((SHIFT_MIN - dist.at) / 60 + 18)} h` : '—'}</span>
				<span class="s">ohne MES (Schichtzettel{dist ? `, Störung um ${fmtClock(dist.at)}` : ''})</span>
			</div>
			<div class="big">
				<span class="k">Verdichtung</span>
				<span class="v">{demo.signals.toLocaleString('de-DE')} → {toErp}</span>
				<span class="s">Maschinensignale → Meldungen ans ERP</span>
			</div>
		</div>
	</section>

	<section class="card">
		<h3><span class="dot" style="background: var(--plan)"></span> IT-Anbindung: Plandaten nach unten, Ist-Daten nach oben</h3>
		<div class="flows">
			{#each FLOWS as f (f.from + f.to)}
				<div class="flow {f.dir}">
					<span class="arrow">{f.dir === 'down' ? '↓' : '↑'}</span>
					<b>{f.from} → {f.to}</b>
					<span>{f.what}</span>
					<span class="std mono">{f.std}</span>
				</div>
			{/each}
		</div>
	</section>

	<div class="row">
		<button onclick={() => demo.reset()}>↺ Nochmal von vorn</button>
		<span class="small muted">Tipp: Wähle bei der Störung diesmal die andere Maßnahme.</span>
	</div>
</div>

<style>
	.fazit {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}
	.dot {
		width: 12px;
		height: 12px;
		border-radius: 50%;
		display: inline-block;
	}
	.kpis {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
		gap: 0.7rem;
	}
	section p {
		margin: 0.8rem 0 0;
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
	.flows {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
		gap: 0.5rem;
	}
	.flow {
		display: grid;
		grid-template-columns: auto 1fr;
		column-gap: 0.6rem;
		align-items: center;
		border: 1px solid var(--line);
		border-left: 4px solid var(--c);
		border-radius: 8px;
		padding: 0.45rem 0.7rem;
		font-size: 0.88rem;
	}
	.flow.down {
		--c: var(--plan);
	}
	.flow.up {
		--c: var(--ist);
	}
	.arrow {
		grid-row: span 3;
		font-size: 1.6rem;
		font-weight: 800;
		color: var(--c);
	}
	.std {
		font-size: 0.74rem;
		color: var(--muted);
	}
</style>
