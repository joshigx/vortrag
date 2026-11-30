<script lang="ts">
	import AppWindow from '#lib/components/AppWindow.svelte';
	import MesGantt from '#lib/components/MesGantt.svelte';
	import ShiftControls from '#lib/components/ShiftControls.svelte';
	import ErpKnowledge from '#lib/components/ErpKnowledge.svelte';
	import { COLORS, PRODUCTS, SHIFT_MIN, fmtClock } from '#lib/sim/data.ts';
	import { demo } from '#lib/sim/demo.svelte.ts';
	import { STAGES, oee } from '#lib/sim/mes.ts';

	const STATUS_CLS: Record<string, string> = {
		läuft: 'run',
		rüstet: 'setup',
		wartet: 'idle',
		störung: 'down',
		fertig: 'done',
		aus: 'off'
	};

	let mes = $derived(demo.mes);
	let dist = $derived(mes?.disturbances[mes.disturbances.length - 1] ?? null);
	let distMachine = $derived(dist ? mes!.machines.find((m) => m.id === dist.machine)! : null);
	let lastFa = $derived(mes ? mes.fas[mes.fas.length - 1] : null);
	let showDecision = $derived(!!mes && !!dist && demo.overrun > 0 && demo.decision === 'none' && !mes.ended);
	let remainderForecast = $derived.by(() => {
		if (!demo.prognosis || !lastFa) return 0;
		// grob: Anteil, der nach Schichtende lackiert würde
		const segs = demo.prognosis.segments[1] ?? [];
		const after = segs.filter((s) => s.kind === 'run' && s.end > SHIFT_MIN).reduce((acc, s) => acc + (s.end - Math.max(s.start, SHIFT_MIN)), 0);
		return Math.ceil(after / PRODUCTS[lastFa.product].paint);
	});
</script>

<AppWindow title="MES" subtitle="Leitstand Werk Hamburg · Linie 1 · Schicht Mo 06:00–14:00" accent="var(--mes)">
	{#if !mes}
		<section class="card empty">
			<h3>Noch keine Fertigungsaufträge</h3>
			<p>Das MES bekommt seine Aufträge vom ERP. Dort müssen zuerst die (vom APS optimierten) Planaufträge für Montag in Fertigungsaufträge umgesetzt und freigegeben werden.</p>
			<button onclick={() => demo.goto('erp')}>Zum ERP →</button>
		</section>
	{:else}
		<section class="card controls">
			<ShiftControls />
			<div class="prog">
				<span class="small muted">Prognose Fertigstellung</span>
				<b class:late={demo.overrun > 0 && (demo.prognosis?.end ?? 0) > mes.shiftEnd}>{demo.prognosis ? fmtClock(demo.prognosis.end) : '—'}</b>
				<span class="small muted">Soll: {fmtClock(demo.sollEnd)}</span>
			</div>
		</section>

		{#if dist}
			<section class="card alarm" class:active={!!distMachine?.downRemaining}>
				<div class="alarm-head">
					<span class="siren">{distMachine?.downRemaining ? '⚠' : '✓'}</span>
					<div>
						<h3>
							{distMachine?.downRemaining ? 'Störung' : 'Störung behoben'}: {STAGES.find((s) => s.id === dist.machine)!.name}
							<span class="tag bad">{dist.code}</span>
						</h3>
						<p>
							{dist.cause} · seit {fmtClock(dist.at)} Uhr ·
							{#if distMachine?.downRemaining}
								Instandhaltung vor Ort, noch ca. <b>{Math.ceil(distMachine.downRemaining)} min</b>
							{:else}
								Stillstand {dist.duration} min
							{/if}
						</p>
						<p class="small">
							Vom SPS-Alarm bis zum Leitstand: <b>&lt; 1 Sekunde</b>. Das MES hat die Prognose sofort neu gerechnet und das ERP informiert.
						</p>
					</div>
				</div>
				{#if demo.overrun > 0 && lastFa}
					<div class="impact">
						<b>Auswirkung:</b> Fertigstellung {mes.ended ? 'tatsächlich' : 'voraussichtlich'} {fmtClock(demo.prognosis!.end)} statt spätestens {fmtClock(SHIFT_MIN)} –
						<b>{demo.overrun} min über Schichtende</b>. Betroffen: {lastFa.id} ({lastFa.orderId}, {lastFa.customer}, Liefertermin Tag {lastFa.due}).
					</div>
				{:else if demo.overrun === 0}
					<div class="impact ok">
						<b>Keine Auswirkung auf das Schichtende:</b> Die Störung trifft keinen Engpass bzw. wird durch Puffer aufgefangen. Das MES erkennt: kein Eingriff nötig.
					</div>
				{/if}
				{#if showDecision}
					<div class="decide">
						<div class="opt">
							<b>Überstunden genehmigen</b>
							<span class="small">Linie läuft ca. {Math.max(15, Math.ceil((demo.overrun + 5) / 15) * 15)} min länger. Kosten für Personal, aber alle Liefertermine halten.</span>
							<button class="primary pulse" style="--accent: var(--mes)" onclick={() => demo.decide('overtime')}>Überstunden</button>
						</div>
						<div class="opt">
							<b>Restmenge auf Tag 2 verschieben</b>
							<span class="small">Ca. {remainderForecast} Stk von {lastFa?.id} bleiben liegen. Tag 2 ist voll → das APS muss neu planen, {lastFa?.orderId} wird verspätet.</span>
							<button class="primary pulse" style="--accent: var(--mes)" onclick={() => demo.decide('defer')}>Verschieben</button>
						</div>
					</div>
				{:else if demo.decision !== 'none'}
					<div class="impact ok">
						<b>Entscheidung:</b>
						{demo.decision === 'overtime'
							? `Überstunden (+${demo.overtime} min) genehmigt – an ERP gemeldet (Personalzeit).`
							: 'Restmenge wird verschoben – ERP und APS sind informiert und planen um.'}
					</div>
				{/if}
			</section>
		{/if}

		<div class="machines">
			{#each STAGES as st, i (st.id)}
				{@const m = mes.machines[i]}
				{@const fa = mes.fas[m.faIdx]}
				{@const k = oee(mes, m, i)}
				<div class="mach {STATUS_CLS[m.status]}">
					<div class="mh">
						<b>{st.name}</b>
						<span class="st">{m.status}</span>
					</div>
					<div class="mf">
						{#if fa && m.status !== 'fertig'}
							<span class="swatch" style:background={COLORS[fa.color].hex}></span>
							{fa.id} · {PRODUCTS[fa.product].short} {COLORS[fa.color].name}
						{:else}
							<span class="muted">kein Auftrag</span>
						{/if}
					</div>
					<div class="mk">
						<span>Stück <b>{m.count}</b></span>
						{#if st.id === 'paint'}
							<span title="Overall Equipment Effectiveness = Verfügbarkeit × Leistung × Qualität">OEE <b>{mes.t > 0 ? Math.round(k.oee * 100) : '—'} %</b></span>
							<span>Rüsten <b>{Math.round(m.setupTime)}'</b></span>
						{:else}
							<span>Belegt <b>{mes.t > 0 ? Math.round((m.busy / Math.max(1, mes.t)) * 100) : '—'} %</b></span>
						{/if}
						{#if m.downTime > 0}<span class="d">Stillstand <b>{Math.round(m.downTime)}'</b></span>{/if}
					</div>
				</div>
			{/each}
		</div>

		<section class="card">
			<h3>Leitstand: Soll / Ist / Prognose</h3>
			<div class="scroll-x"><div style="min-width: 560px"><MesGantt /></div></div>
		</section>

		<section class="card">
			<h3>Fertigungsaufträge (vom ERP) <span class="tag">Feinsteuerung & BDE</span></h3>
			<div class="scroll-x">
				<table>
					<thead>
						<tr>
							<th>FA</th><th>Kundenauftrag</th><th>Material</th><th class="num">Soll</th><th class="num">Gut</th><th class="num">Ausschuss</th>
							<th>Fortschritt</th><th>Status</th><th>Soll-Ende</th><th>Prognose</th>
						</tr>
					</thead>
					<tbody>
						{#each mes.fas as f (f.id)}
							{@const pe = demo.prognosis?.faEnd[f.id]}
							{@const se = demo.sollFaEnd[f.id]}
							<tr>
								<td><b>{f.id}</b></td>
								<td>{f.orderId}</td>
								<td><span class="swatch" style:background={COLORS[f.color].hex}></span> {PRODUCTS[f.product].short} {COLORS[f.color].name}</td>
								<td class="num">{f.qty}</td>
								<td class="num">{f.done[2]}</td>
								<td class="num" class:bad={f.scrap > 0}>{f.scrap}</td>
								<td>
									<div class="bar" title="Schweißen / Lackieren / Montage">
										<i style:width={`${(f.done[2] / f.qty) * 100}%`}></i>
										<i class="paint" style:width={`${((f.done[1] + f.scrap - f.done[2]) / f.qty) * 100}%`}></i>
									</div>
								</td>
								<td><span class="tag" class:good={f.status === 'fertig'} class:warn={f.status === 'in Arbeit'} class:bad={f.status === 'Rest offen'}>{f.status}</span></td>
								<td>{se !== undefined ? fmtClock(se) : '—'}</td>
								<td
									class:late={pe !== undefined && f.status !== 'fertig' && (pe > SHIFT_MIN || (se !== undefined && pe > se + 5))}
									class:ahead={pe !== undefined && se !== undefined && pe <= se + 5}
								>
									{pe !== undefined ? fmtClock(pe) : '—'}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<p class="small muted" style="margin: 0.5rem 0 0">Das MES zerlegt die Aufträge in Arbeitsgänge, versorgt jede Maschine mit Programm/Rezept und erfasst jedes Stück (Betriebs- und Maschinendatenerfassung).</p>
		</section>

		<section class="card">
			<h3>Mit vs. ohne MES: Was weiß das ERP?</h3>
			<ErpKnowledge />
		</section>
	{/if}
</AppWindow>

<style>
	.empty p {
		margin: 0 0 0.8rem;
		color: var(--ink-2);
	}
	.controls {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 1rem;
		flex-wrap: wrap;
	}
	.prog {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
	}
	.prog b {
		font-size: 1.4rem;
		font-variant-numeric: tabular-nums;
	}
	.prog b.late {
		color: var(--bad);
	}
	.alarm {
		border: 2px solid var(--bad);
		background: #fff;
	}
	.alarm.active {
		background: #fff5f5;
		animation: border-blink 1s infinite alternate;
	}
	@keyframes border-blink {
		to {
			border-color: #fca5a5;
		}
	}
	.alarm-head {
		display: flex;
		gap: 0.8rem;
	}
	.alarm-head p {
		margin: 0.15rem 0;
	}
	.siren {
		font-size: 2rem;
		line-height: 1;
		color: var(--bad);
	}
	.alarm:not(.active) .siren {
		color: var(--good);
	}
	.impact {
		margin-top: 0.6rem;
		background: var(--bad-soft);
		border-radius: 8px;
		padding: 0.5rem 0.7rem;
		font-size: 0.9rem;
	}
	.impact.ok {
		background: var(--good-soft);
	}
	.decide {
		margin-top: 0.7rem;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
		gap: 0.7rem;
	}
	.opt {
		border: 1px solid var(--line-2);
		border-radius: 8px;
		padding: 0.6rem 0.7rem;
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		background: #fff;
	}
	.opt button {
		align-self: flex-start;
		margin-top: 0.2rem;
	}
	.machines {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
		gap: 0.7rem;
	}
	.mach {
		--c: #94a3b8;
		background: #fff;
		border: 1px solid var(--line);
		border-top: 5px solid var(--c);
		border-radius: 10px;
		padding: 0.55rem 0.7rem;
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		font-size: 0.85rem;
	}
	.mach.run {
		--c: #16a34a;
	}
	.mach.setup {
		--c: #f59e0b;
	}
	.mach.idle {
		--c: #94a3b8;
	}
	.mach.down {
		--c: #dc2626;
		background: #fff5f5;
	}
	.mach.done {
		--c: #0f766e;
	}
	.mh {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.4rem;
	}
	.st {
		font-size: 0.72rem;
		font-weight: 700;
		text-transform: uppercase;
		color: #fff;
		background: var(--c);
		padding: 0.05rem 0.45rem;
		border-radius: 999px;
	}
	.mk {
		display: flex;
		gap: 0.8rem;
		flex-wrap: wrap;
		color: var(--muted);
		font-size: 0.8rem;
	}
	.mk b {
		color: var(--ink);
		font-variant-numeric: tabular-nums;
	}
	.mk .d b {
		color: var(--bad);
	}
	.bar {
		width: 110px;
		height: 10px;
		background: #e2e8f0;
		border-radius: 5px;
		display: flex;
		overflow: hidden;
	}
	.bar i {
		display: block;
		height: 100%;
		background: var(--good);
		transition: width 0.3s;
	}
	.bar i.paint {
		background: #86efac;
	}
	td.bad {
		color: var(--bad);
		font-weight: 700;
	}
	td.late {
		color: var(--bad);
		font-weight: 700;
	}
	td.ahead {
		color: var(--good);
	}
</style>
