<script lang="ts">
	import AppWindow from '#lib/components/AppWindow.svelte';
	import Planboard from '#lib/components/Planboard.svelte';
	import ErpKnowledge from '#lib/components/ErpKnowledge.svelte';
	import { COLORS, DAY_CAP, NEW_ORDER, PRODUCTS } from '#lib/sim/data.ts';
	import { NEW_ID, demo } from '#lib/sim/demo.svelte.ts';

	const MRP_STEPS = [
		{ t: 'Primärbedarf', d: 'Welche Fahrräder werden wann gebraucht?' },
		{ t: 'Materialbedarf', d: 'Stücklistenauflösung, Netto-Bedarf, Bestellvorschläge' },
		{ t: 'Durchlauf­terminierung', d: 'Rückwärts vom Liefertermin, feste Plan-Durchlaufzeiten' },
		{ t: 'Kapazitäts­bedarf', d: 'Belastung je Arbeitsplatz – Kapazität unbegrenzt' }
	];

	let plan = $derived(demo.erpPlan);
	let atRisk = $derived(plan.byDay.flat().filter((s) => s.end > DAY_CAP));
	let shortRows = $derived(demo.material.filter((r) => r.shortFor.length > 0));

	let primary = $derived.by(() => {
		const sums: Record<string, number> = {};
		for (const o of demo.orders) sums[o.product] = (sums[o.product] ?? 0) + o.qty;
		return sums;
	});

	/** Status je Plan-/Fertigungsauftrag aus Sicht des ERP */
	function poStatus(jobId: string) {
		const fa = demo.mes?.fas.find((f) => f.jobId === jobId);
		if (!fa) return { label: 'Planauftrag', cls: '' };
		if (fa.status === 'fertig') return { label: `${fa.id} · fertig`, cls: 'good' };
		if (fa.status === 'in Arbeit') return { label: `${fa.id} · in Arbeit`, cls: 'warn' };
		if (fa.status === 'Rest offen') return { label: `${fa.id} · Rest offen`, cls: 'bad' };
		return { label: `${fa.id} · freigegeben`, cls: '' };
	}
	function faOf(jobId: string) {
		return demo.mes?.fas.find((f) => f.jobId === jobId);
	}
</script>

<AppWindow title="ERP" subtitle="Radwerk Nord GmbH · Werk Hamburg (HH01) · Vertrieb · Materialwirtschaft · Produktion" accent="var(--erp)">
	<!-- 1. Kundenaufträge -->
	<section class="card">
		<h3>Kundenaufträge <span class="tag">Vertrieb</span></h3>
		<div class="scroll-x">
			<table>
				<thead>
					<tr>
						<th>Auftrag</th>
						<th>Kunde</th>
						<th>Material</th>
						<th class="num">Menge</th>
						<th>Wunschtermin</th>
						<th>Bestätigt</th>
					</tr>
				</thead>
				<tbody>
					{#each demo.orders as o (o.id)}
						<tr class:new={o.isNew}>
							<td><b>{o.id}</b></td>
							<td>{o.customer}</td>
							<td><span class="swatch" style:background={COLORS[o.color].hex}></span> {PRODUCTS[o.product].name} {COLORS[o.color].name}</td>
							<td class="num">{o.qty}</td>
							<td>Tag {o.due}</td>
							<td>
								{#if o.isNew}
									{#if demo.atpDone}
										<span class="tag good">Tag 3 ✓ (APS)</span>
									{:else if demo.mrpStage >= 5}
										<span class="tag bad">Tag 3 ⚠ ungesichert</span>
									{:else}
										<span class="tag warn">Tag 3 (ERP lokal)</span>
									{/if}
								{:else}
									Tag {o.due}
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>

		{#if !demo.newOrderEntered}
			<div class="row" style="margin-top: 0.8rem">
				{#if !demo.orderFormOpen}
					<button class="primary" class:pulse={demo.step === 1} style="--accent: var(--erp)" onclick={() => (demo.orderFormOpen = true)}>
						＋ Kundenauftrag erfassen
					</button>
					<span class="small muted">Eingang per EDI vom Fahrradhaus Schmidt</span>
				{/if}
			</div>
			{#if demo.orderFormOpen}
				<div class="form">
					<div class="form-title">Kundenauftrag anlegen <span class="tag">EDI-Eingang</span></div>
					<label>Auftrag <input value={NEW_ORDER.id} readonly /></label>
					<label>Kunde <input value={NEW_ORDER.customer} readonly /></label>
					<label>Material <input value={`${PRODUCTS[NEW_ORDER.product].name}`} readonly /></label>
					<label>Farbe <input value={COLORS[NEW_ORDER.color].name} readonly /></label>
					<label>Menge <input value={`${NEW_ORDER.qty} Stk`} readonly /></label>
					<label>Wunschtermin <input value={`Tag ${NEW_ORDER.due}`} readonly /></label>
					<div class="row form-actions">
						<button class="primary pulse" style="--accent: var(--erp)" onclick={() => demo.enterOrder()}>Sichern</button>
						<button onclick={() => (demo.orderFormOpen = false)}>Abbrechen</button>
					</div>
				</div>
			{/if}
		{:else}
			<div class="atp">
				<div class="atp-title">Verfügbarkeitsprüfung im ERP für {NEW_ID} <span class="tag">lokal · Werk Hamburg</span></div>
				<ul class="checks">
					<li class="ok">Lagerbestand E-Bike schwarz im Werk Hamburg: <b>0 Stk</b> → Eigenfertigung</li>
					<li class="ok">Feste Plan-Durchlaufzeit 2 Tage → Liefertermin <b>Tag 3</b> zugesagt</li>
					<li class="no">Nicht geprüft: freie Kapazität der Lackieranlage</li>
					<li class="no">Nicht geprüft: Akku-Verfügbarkeit (erst im MRP-Lauf)</li>
					<li class="no">Nicht geprüft: Bestände im Zentrallager Kassel und im Werk Leipzig</li>
				</ul>
			</div>
		{/if}
	</section>

	<!-- 2. MRP-Lauf -->
	<section class="card">
		<h3>Bedarfsplanung (MRP-Lauf) <span class="tag">Sukzessivplanung</span></h3>
		<div class="mrp">
			{#each MRP_STEPS as s, i (i)}
				<div class="mstep" class:done={demo.mrpStage > i + 1 || demo.mrpStage >= 5} class:cur={demo.mrpStage === i + 1}>
					<span class="no">{i + 1}</span>
					<b>{s.t}</b>
					<span class="small">{s.d}</span>
				</div>
				{#if i < MRP_STEPS.length - 1}<span class="marr">→</span>{/if}
			{/each}
		</div>
		<div class="row" style="margin: 0.8rem 0 0.3rem">
			<button
				class="primary"
				class:pulse={demo.step === 2 && demo.mrpStage === 0}
				style="--accent: var(--erp)"
				disabled={demo.mrpStage > 0 && demo.mrpStage < 5}
				onclick={() => demo.runMrp()}
			>
				{demo.mrpStage >= 5 ? '↻ MRP-Lauf wiederholen' : demo.mrpStage > 0 ? 'MRP-Lauf läuft …' : '▶ MRP-Lauf starten'}
			</button>
			{#if !demo.newOrderEntered && demo.mrpStage === 0}
				<span class="small muted">Tipp: zuerst den neuen Kundenauftrag erfassen.</span>
			{/if}
		</div>

		{#if demo.mrpStage >= 1}
			<div class="res">
				<h4>1 · Primärbedarf diese Woche</h4>
				<div class="row">
					{#each Object.entries(primary) as [p, n] (p)}
						<span class="tag">{PRODUCTS[p as keyof typeof PRODUCTS].name}: <b>{n} Stk</b></span>
					{/each}
				</div>
			</div>
		{/if}
		{#if demo.mrpStage >= 2}
			<div class="res">
				<h4>2 · Materialbedarf (Stücklistenauflösung)</h4>
				<div class="scroll-x">
					<table>
						<thead>
							<tr><th>Komponente</th><th class="num">Bruttobedarf</th><th class="num">Bestand</th><th class="num">Nettobedarf</th><th>Bestellvorschlag</th></tr>
						</thead>
						<tbody>
							{#each demo.material as r (r.id)}
								<tr class:short={r.shortFor.length > 0}>
									<td>{r.id} {r.name}</td>
									<td class="num">{r.gross}</td>
									<td class="num">{r.stock}</td>
									<td class="num">{r.net}</td>
									<td>
										{#if r.net > 0}
											<span class="tag bad">{r.net} Stk · WBZ {r.wbz} Tage → frühestens Tag {1 + r.wbz}</span>
										{:else}
											<span class="tag good">gedeckt</span>
										{/if}
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
				{#each shortRows as r (r.id)}
					{#each r.shortFor as s (s.orderId)}
						<p class="callout bad">Fehlteil: <b>{s.qty}× {r.name}</b> für {s.orderId} (Liefertermin Tag {s.due}) – Nachschub erst Tag {1 + r.wbz}.</p>
					{/each}
				{/each}
			</div>
		{/if}
		{#if demo.mrpStage >= 3}
			<div class="res">
				<h4>3 · Durchlaufterminierung</h4>
				<p class="small">Rückwärtsterminierung: Jeder Auftrag wird an seinem Bedarfstag lackiert, innerhalb des Tages in Reihenfolge des Auftragseingangs. Rüstzeiten hängen von der Farbfolge ab – das ERP optimiert sie nicht.</p>
			</div>
		{/if}
		{#if demo.mrpStage >= 4}
			<div class="res">
				<h4>4 · Kapazitätsbedarf Lackieranlage (Engpass)</h4>
				<Planboard {plan} highlight={NEW_ID} />
			</div>
		{/if}
		{#if demo.mrpStage >= 5}
			<div class="summary">
				<div class="callout bad">
					<b>Ergebnis der Sukzessivplanung:</b> Überlast an {plan.overloadDays.length} Tagen (max. {plan.maxLoadPct} %),
					{plan.setupTotal} min Rüstzeit pro Woche, {atRisk.length} Aufträge enden erst nach der Kapazitätsgrenze
					({atRisk.map((s) => s.job.orderId).join(', ')}).
				</div>
				<div class="callout warn">
					<b>Keine Rückkopplung:</b> Der in Stufe 0 zugesagte Termin für {NEW_ID} bleibt stehen, obwohl Stufe 2 (Material) und
					Stufe 4 (Kapazität) Probleme zeigen. Der Disponent muss das jetzt von Hand auflösen – <b>genau hier setzt das APS an.</b>
				</div>
			</div>
		{/if}
	</section>

	<!-- 3. Plan- / Fertigungsaufträge -->
	<section class="card">
		<h3>Plan- und Fertigungsaufträge Lackieranlage <span class="tag">Produktion</span></h3>
		{#if !demo.transferred}
			<p class="muted small">Noch keine optimierten Planaufträge vom APS. Sobald das APS seinen Plan überträgt, erscheinen sie hier.</p>
		{:else}
			<div class="scroll-x">
				<table>
					<thead>
						<tr><th>Tag</th><th>Pos.</th><th>Planauftrag</th><th>Kundenauftrag</th><th>Material</th><th class="num">Menge</th><th>Status</th><th class="num">Gut (Ist)</th></tr>
					</thead>
					<tbody>
						{#each demo.apsPlan!.byDay as slots, d (d)}
							{#each slots as s, k (s.job.id)}
								{@const st = poStatus(s.job.id)}
								{@const fa = faOf(s.job.id)}
								<tr class:day1={d === 0}>
									<td>Tag {d + 1}</td>
									<td>{k + 1}</td>
									<td>{s.job.id}</td>
									<td>{s.job.orderId}</td>
									<td><span class="swatch" style:background={COLORS[s.job.color].hex}></span> {s.job.qty}× {PRODUCTS[s.job.product].short} {COLORS[s.job.color].name}</td>
									<td class="num">{s.job.qty}</td>
									<td><span class="tag {st.cls}">{st.label}</span></td>
									<td class="num">{fa ? `${fa.done[2]}${fa.scrap ? ` (+${fa.scrap} A)` : ''}` : ''}</td>
								</tr>
							{/each}
						{/each}
					</tbody>
				</table>
			</div>
			<div class="row" style="margin-top: 0.8rem">
				<button
					class="primary"
					class:pulse={!demo.released}
					style="--accent: var(--erp)"
					disabled={demo.released}
					onclick={() => demo.releaseDay1()}
				>
					{demo.released ? '✓ Tag 1 an MES freigegeben' : 'Tag 1: Fertigungsaufträge anlegen & an MES freigeben'}
				</button>
				{#if demo.released}
					<button onclick={() => demo.goto('mes')}>Zum MES-Leitstand →</button>
				{/if}
			</div>
		{/if}
	</section>

	<!-- 4. Rückmeldungen -->
	<div class="grid2">
		<section class="card">
			<h3>Rückmeldungen aus der Fertigung <span class="tag" style="color: var(--ist)">Ist-Daten vom MES</span></h3>
			{#if demo.confirmations.length === 0}
				<p class="muted small">Noch keine Rückmeldungen.</p>
			{:else}
				<div class="scroll-x conf">
					<table>
						<thead><tr><th>Zeit</th><th>FA</th><th>Art</th><th class="num">Gut</th><th class="num">Aus.</th><th>Info</th></tr></thead>
						<tbody>
							{#each demo.confirmations as c (c.id)}
								<tr class:hl={c.type === 'Fertig' || c.type === 'Maßnahme' || c.type === 'Schichtende'}>
									<td>{c.time}</td>
									<td>{c.fa}</td>
									<td>{c.type}</td>
									<td class="num">{c.good}</td>
									<td class="num">{c.scrap}</td>
									<td class="small">{c.text}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{/if}
		</section>
		<section class="card">
			<h3>Was weiß das ERP gerade?</h3>
			<ErpKnowledge />
		</section>
	</div>
</AppWindow>

<style>
	tr.new td {
		background: var(--aps-soft);
	}
	tr.short td {
		background: var(--bad-soft);
	}
	tr.day1 td {
		background: var(--erp-soft);
	}
	tr.hl td {
		font-weight: 600;
	}
	.form {
		margin-top: 0.8rem;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
		gap: 0.6rem;
		background: var(--erp-soft);
		border: 1px solid color-mix(in srgb, var(--erp) 30%, white);
		border-radius: 8px;
		padding: 0.8rem;
	}
	.form-title {
		grid-column: 1 / -1;
		font-weight: 700;
	}
	.form-actions {
		grid-column: 1 / -1;
	}
	label {
		display: flex;
		flex-direction: column;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--muted);
		gap: 0.15rem;
	}
	input {
		font: inherit;
		font-size: 0.9rem;
		padding: 0.35rem 0.5rem;
		border: 1px solid var(--line-2);
		border-radius: 6px;
		background: #fff;
		color: var(--ink);
	}
	.atp {
		margin-top: 0.8rem;
		border: 1px solid var(--line);
		border-radius: 8px;
		padding: 0.6rem 0.8rem;
		background: #fafafa;
	}
	.atp-title {
		font-weight: 700;
		margin-bottom: 0.3rem;
	}
	.checks {
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: 0.88rem;
	}
	.checks li::before {
		display: inline-block;
		width: 1.3rem;
		font-weight: 800;
	}
	.checks li.ok::before {
		content: '✓';
		color: var(--good);
	}
	.checks li.no {
		color: var(--bad);
	}
	.checks li.no::before {
		content: '✗';
	}
	.mrp {
		display: flex;
		align-items: stretch;
		gap: 0.4rem;
		flex-wrap: wrap;
	}
	.mstep {
		flex: 1 1 150px;
		border: 1.5px solid var(--line-2);
		border-radius: 8px;
		padding: 0.5rem 0.6rem;
		display: flex;
		flex-direction: column;
		gap: 0.1rem;
		background: #fff;
		transition: all 0.3s;
		position: relative;
	}
	.mstep .small {
		color: var(--muted);
		font-size: 0.75rem;
	}
	.mstep .no {
		font-size: 0.7rem;
		font-weight: 800;
		color: var(--muted);
	}
	.mstep.cur {
		border-color: var(--erp);
		background: var(--erp-soft);
		box-shadow: 0 0 0 3px color-mix(in srgb, var(--erp) 25%, transparent);
	}
	.mstep.done {
		border-color: var(--erp);
	}
	.mstep.done .no::after {
		content: ' ✓';
		color: var(--erp);
	}
	.marr {
		align-self: center;
		color: var(--muted);
		font-weight: 700;
	}
	.res {
		margin-top: 0.9rem;
		animation: appear 0.4s ease-out;
	}
	.res h4 {
		font-size: 0.88rem;
		margin-bottom: 0.4rem;
		color: var(--erp);
	}
	.res p {
		margin: 0.4rem 0 0;
	}
	@keyframes appear {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
	.summary {
		margin-top: 0.9rem;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		animation: appear 0.4s ease-out;
	}
	.conf {
		max-height: 300px;
		overflow-y: auto;
	}
	@media (max-width: 700px) {
		.marr {
			display: none;
		}
	}
</style>
