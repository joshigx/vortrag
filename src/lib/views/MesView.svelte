<script lang="ts">
	import AppWindow from '#lib/components/AppWindow.svelte';
	import MesGantt from '#lib/components/MesGantt.svelte';
	import ShiftControls from '#lib/components/ShiftControls.svelte';
	import ErpKnowledge from '#lib/components/ErpKnowledge.svelte';
	import { COLORS, PRODUCTS, SHIFT_MIN, fmtClock } from '#lib/sim/data.ts';
	import { demo } from '#lib/sim/demo.svelte.ts';
	import { STAGES } from '#lib/sim/mes.ts';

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
	let overtimeMin = $derived(Math.max(15, Math.ceil((demo.overrun + 5) / 15) * 15));
</script>

<AppWindow title="MES" subtitle="Leitstand Werk Hamburg · Schicht Montag 06:00–14:00" accent="var(--mes)">
	{#if !mes}
		<section class="card empty">
			<h3>Noch keine Aufträge für die Fertigung</h3>
			<p>Das MES bekommt seine Aufträge vom ERP. Zuerst im APS planen und den Plan übergeben.</p>
			<button onclick={() => demo.goto('aps')}>Zum APS →</button>
		</section>
	{:else}
		<section class="card controls">
			<ShiftControls />
			<div class="prog">
				<span class="small muted">Voraussichtlich fertig</span>
				<b class:late={(demo.prognosis?.end ?? 0) > mes.shiftEnd}>{demo.prognosis ? fmtClock(demo.prognosis.end) : '—'}</b>
				<span class="small muted">Plan: {fmtClock(demo.sollEnd)} · Schichtende {fmtClock(SHIFT_MIN)}</span>
			</div>
		</section>

		{#if dist}
			<section class="card alarm" class:active={!!distMachine?.downRemaining}>
				<h3>
					{distMachine?.downRemaining ? '⚠ Störung' : '✓ Störung behoben'}: {STAGES.find((s) => s.id === dist.machine)!.name}
				</h3>
				<p>
					{dist.cause} seit {fmtClock(dist.at)} Uhr.
					{#if distMachine?.downRemaining}Reparatur dauert noch ca. <b>{Math.ceil(distMachine.downRemaining)} min</b>.{/if}
					Das MES hat das <b>sofort</b> erkannt und dem ERP gemeldet.
				</p>
				{#if demo.overrun > 0 && lastFa}
					<p class="impact">
						<b>Folge:</b> Fertig erst um {fmtClock(demo.prognosis!.end)} – {demo.overrun} min nach Schichtende. Betroffen:
						{lastFa.orderId} ({lastFa.customer}), Liefertermin heute.
					</p>
				{:else}
					<p class="impact ok"><b>Keine Folgen:</b> Puffer fangen die Störung auf, die Schicht wird trotzdem pünktlich fertig.</p>
				{/if}
				{#if showDecision}
					<div class="decide">
						<button class="primary pulse" style="--accent: var(--mes)" onclick={() => demo.decide('overtime')}>
							Überstunden (+{overtimeMin} min)
							<small>alle Termine halten</small>
						</button>
						<button class="primary pulse" style="--accent: var(--mes)" onclick={() => demo.decide('defer')}>
							Rest auf Dienstag verschieben
							<small>{lastFa?.orderId} kommt zu spät</small>
						</button>
					</div>
				{:else if demo.decision !== 'none'}
					<p class="impact ok">
						<b>Entscheidung:</b>
						{demo.decision === 'overtime' ? `Überstunden (+${demo.overtime} min).` : 'Rest wird verschoben.'} ERP und APS sind informiert.
					</p>
				{/if}
			</section>
		{/if}

		<div class="machines">
			{#each STAGES as st, i (st.id)}
				{@const m = mes.machines[i]}
				{@const fa = mes.fas[m.faIdx]}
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
					<div class="mk">Stück: <b>{m.count}</b>{#if m.downTime > 0} · Stillstand <b class="d">{Math.round(m.downTime)} min</b>{/if}</div>
					{#if st.id === 'paint'}
						<button class="fault" disabled={mes.ended || !!demo.activeDisturbance || mes.t === 0} onclick={() => demo.disturb('paint')}>
							⚡ Störung auslösen
						</button>
					{/if}
				</div>
			{/each}
		</div>

		<section class="card">
			<h3>Leitstand: Plan (Soll) und Wirklichkeit (Ist)</h3>
			<div class="scroll-x"><div style="min-width: 560px"><MesGantt /></div></div>
		</section>

		<section class="card">
			<h3>Fertigungsaufträge <span class="tag">vom ERP</span></h3>
			<div class="scroll-x">
				<table>
					<thead>
						<tr><th>FA</th><th>Kundenauftrag</th><th>Material</th><th>Fortschritt</th><th>Status</th><th>Fertig ca.</th></tr>
					</thead>
					<tbody>
						{#each mes.fas as f (f.id)}
							{@const pe = demo.prognosis?.faEnd[f.id]}
							{@const se = demo.sollFaEnd[f.id]}
							<tr>
								<td><b>{f.id}</b></td>
								<td>{f.orderId}</td>
								<td><span class="swatch" style:background={COLORS[f.color].hex}></span> {PRODUCTS[f.product].short} {COLORS[f.color].name}</td>
								<td>
									<div class="prog-cell">
										<div class="bar"><i style:width={`${(f.done[2] / f.qty) * 100}%`}></i></div>
										<span>{f.done[2]}/{f.qty}{f.scrap ? ` · ${f.scrap} Ausschuss` : ''}</span>
									</div>
								</td>
								<td><span class="tag" class:good={f.status === 'fertig'} class:warn={f.status === 'in Arbeit'} class:bad={f.status === 'Rest offen'}>{f.status}</span></td>
								<td class:late={pe !== undefined && f.status !== 'fertig' && (pe > SHIFT_MIN || (se !== undefined && pe > se + 5))}>
									{pe !== undefined ? fmtClock(pe) : '—'}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>

		<section class="card">
			<h3>Was weiß das ERP? – mit und ohne MES</h3>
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
		font-size: 1.5rem;
		font-variant-numeric: tabular-nums;
	}
	.prog b.late {
		color: var(--bad);
	}
	.alarm {
		border: 2px solid var(--bad);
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
	.alarm h3 {
		color: var(--bad);
	}
	.alarm:not(.active) h3 {
		color: var(--good);
	}
	.alarm p {
		margin: 0.3rem 0 0;
	}
	.impact {
		background: var(--bad-soft);
		border-radius: 8px;
		padding: 0.45rem 0.7rem;
		margin-top: 0.6rem !important;
	}
	.impact.ok {
		background: var(--good-soft);
	}
	.decide {
		display: flex;
		gap: 0.7rem;
		flex-wrap: wrap;
		margin-top: 0.7rem;
	}
	.decide button {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		font-size: 1rem;
		padding: 0.55rem 1rem;
	}
	.decide small {
		font-weight: 500;
		opacity: 0.9;
		font-size: 0.78rem;
	}
	.machines {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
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
		font-size: 0.86rem;
	}
	.mach.run {
		--c: #16a34a;
	}
	.mach.setup {
		--c: #f59e0b;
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
		color: var(--muted);
	}
	.mk b {
		color: var(--ink);
	}
	.mk b.d {
		color: var(--bad);
	}
	.fault {
		align-self: flex-start;
		margin-top: 0.1rem;
		font-size: 0.8rem;
		padding: 0.3rem 0.6rem;
		color: var(--bad);
		border-color: color-mix(in srgb, var(--bad) 40%, white);
	}
	.prog-cell {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.bar {
		width: 80px;
		height: 9px;
		background: #e2e8f0;
		border-radius: 5px;
		overflow: hidden;
	}
	.bar i {
		display: block;
		height: 100%;
		background: var(--good);
		transition: width 0.3s;
	}
	td.late {
		color: var(--bad);
		font-weight: 700;
	}
</style>
