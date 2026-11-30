<script lang="ts">
	import { COLORS, DAY_CAP, PRODUCTS, SHIFT_MIN, fmtClock } from '#lib/sim/data.ts';
	import type { Plan } from '#lib/sim/planning.ts';

	interface Props {
		plan: Plan;
		maxMin?: number;
		/** Tage, die als "Ist" (bereits gefertigt) markiert werden */
		doneDays?: number;
		highlight?: string | null;
	}
	let { plan, maxMin = 720, doneDays = 0, highlight = null }: Props = $props();

	const DAYNAMES = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So', 'Mo'];
	const ROW = 40;
	const pct = (m: number) => `${(m / maxMin) * 100}%`;
	let hours = $derived(Array.from({ length: Math.floor(maxMin / 60) + 1 }, (_, i) => i * 60));
	let slots = $derived(plan.byDay.flat());
</script>

<div class="wrap">
<div class="board">
	<div class="axis">
		<div class="lbl"></div>
		<div class="ticks">
			{#each hours as h (h)}
				<span style:left={pct(h)}>{fmtClock(h).slice(0, 2)}</span>
			{/each}
		</div>
	</div>
	<div class="body">
		<div class="labels">
			{#each plan.byDay as _, i (i)}
				{@const load = plan.loads[i]}
				<div class="day" style:height={`${ROW}px`}>
					<b>Tag {i + 1}</b>
					<span class="dn">{DAYNAMES[i]}</span>
					{#if i < doneDays}
						<span class="load done">Ist</span>
					{:else}
						<span class="load" class:over={load > DAY_CAP}>{Math.round((load / DAY_CAP) * 100)}%</span>
					{/if}
				</div>
			{/each}
		</div>
		<div class="lane" style:height={`${plan.byDay.length * ROW}px`}>
			{#each plan.byDay as _, i (i)}
				<div class="stripe" class:odd={i % 2 === 1} class:done={i < doneDays} style:top={`${i * ROW}px`} style:height={`${ROW}px`}></div>
			{/each}
			<div class="overzone" style:left={pct(DAY_CAP)}></div>
			<div class="vline cap" style:left={pct(DAY_CAP)} title="Kapazitätsgrenze (450 min)"></div>
			<div class="vline shift" style:left={pct(SHIFT_MIN)} title="Schichtende 14:00"></div>
			{#each hours as h (h)}
				<div class="grid" style:left={pct(h)}></div>
			{/each}

			<!-- eine flache, per Auftrags-ID verschlüsselte Liste: so gleiten Blöcke beim Umplanen zwischen den Tagen -->
			{#each slots as s (s.job.id)}
				<div
					class="setup"
					class:long={s.setup >= 60}
					class:none={s.setup === 0}
					style:left={pct(s.setupStart)}
					style:width={pct(s.setup)}
					style:top={`${(s.day - 1) * ROW + 7}px`}
					title={`Rüsten ${s.setup} min${s.setup >= 60 ? ' (dunkel → hell: Komplettreinigung)' : ''}`}
				>
					{#if s.setup >= 30}<span>{s.setup}'</span>{/if}
				</div>
				<div
					class="job"
					class:late={s.late}
					class:new={s.job.isNew}
					class:rem={s.job.id.endsWith('-R')}
					class:hl={highlight === s.job.orderId}
					style:left={pct(s.start)}
					style:width={pct(s.end - s.start)}
					style:top={`${(s.day - 1) * ROW + 4}px`}
					style:--c={COLORS[s.job.color].hex}
					style:--t={COLORS[s.job.color].text}
					title={`${s.job.orderId} · ${s.job.customer}\n${s.job.qty}× ${PRODUCTS[s.job.product].name} ${COLORS[s.job.color].name}\nLiefertermin Tag ${s.job.due}\n${fmtClock(s.start)}–${fmtClock(s.end)}`}
				>
					<span class="t">{s.job.isNew ? '★ ' : ''}{s.job.id.endsWith('-R') ? 'Rest ' : ''}{s.job.orderId}</span>
					<span class="q">{s.job.qty}× {PRODUCTS[s.job.product].short} · T{s.job.due}</span>
				</div>
			{/each}
			{#each plan.loads as load, i (i)}
				{#if load > DAY_CAP}
					<div
						class="overflow"
						style:left={pct(DAY_CAP)}
						style:width={pct(load - DAY_CAP)}
						style:top={`${i * ROW + 2}px`}
						style:height={`${ROW - 4}px`}
					></div>
				{/if}
			{/each}
		</div>
	</div>
	<div class="legend small">
		<span><i class="lg-setup"></i> Rüstzeit</span>
		<span><i class="lg-over"></i> Überlast (über Kapazität)</span>
		<span><i class="lg-cap"></i> Kapazitätsgrenze 13:30</span>
		<span><i class="lg-shift"></i> Schichtende 14:00</span>
		<span>T3 = Liefertermin Tag 3 · ★ = neuer Auftrag</span>
	</div>
</div>
</div>

<style>
	.board {
		--lbl: 96px;
		font-size: 0.78rem;
		user-select: none;
	}
	.axis {
		display: flex;
		height: 18px;
	}
	.axis .lbl {
		width: var(--lbl);
		flex-shrink: 0;
	}
	.ticks {
		position: relative;
		flex: 1;
		color: var(--muted);
		font-size: 0.7rem;
	}
	.ticks span {
		position: absolute;
		transform: translateX(-50%);
	}
	.body {
		display: flex;
	}
	.labels {
		width: var(--lbl);
		flex-shrink: 0;
	}
	.day {
		display: flex;
		align-items: center;
		gap: 0.3rem;
		padding-right: 0.4rem;
		white-space: nowrap;
	}
	.dn {
		color: var(--muted);
	}
	.load {
		margin-left: auto;
		font-variant-numeric: tabular-nums;
		font-weight: 600;
		color: var(--good);
		font-size: 0.72rem;
	}
	.load.over {
		color: var(--bad);
	}
	.load.done {
		color: var(--muted);
	}
	.wrap {
		overflow-x: auto;
	}
	.wrap > .board {
		min-width: 560px;
	}
	.lane {
		position: relative;
		flex: 1;
		border: 1px solid var(--line);
		border-radius: 6px;
		overflow: hidden;
		background: #fff;
		min-width: 0;
	}
	.stripe {
		position: absolute;
		left: 0;
		right: 0;
	}
	.stripe.odd {
		background: #f8fafc;
	}
	.stripe.done {
		background: repeating-linear-gradient(135deg, #f1f5f9 0 6px, #e2e8f0 6px 7px);
	}
	.overzone {
		position: absolute;
		top: 0;
		bottom: 0;
		right: 0;
		background: rgb(220 38 38 / 0.045);
	}
	.grid {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 1px;
		background: rgb(148 163 184 / 0.18);
	}
	.vline {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 0;
		z-index: 3;
	}
	.vline.cap {
		border-left: 2px dashed var(--bad);
	}
	.vline.shift {
		border-left: 2px solid #0f172a;
	}
	.setup,
	.job {
		position: absolute;
		transition:
			left 0.8s cubic-bezier(0.65, 0, 0.35, 1),
			top 0.8s cubic-bezier(0.65, 0, 0.35, 1),
			width 0.8s cubic-bezier(0.65, 0, 0.35, 1);
	}
	.setup {
		height: 26px;
		background: repeating-linear-gradient(135deg, #cbd5e1 0 4px, #e2e8f0 4px 8px);
		border-radius: 3px;
		display: grid;
		place-items: center;
		color: #334155;
		font-size: 0.66rem;
		font-weight: 700;
		z-index: 1;
	}
	.setup.none {
		opacity: 0;
	}
	.setup.long {
		background: repeating-linear-gradient(135deg, #fca5a5 0 4px, #fee2e2 4px 8px);
		color: #7f1d1d;
	}
	.job {
		height: 32px;
		background: var(--c);
		color: var(--t);
		border-radius: 4px;
		border: 1px solid rgb(0 0 0 / 0.25);
		padding: 1px 5px;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		justify-content: center;
		line-height: 1.1;
		z-index: 2;
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.12);
	}
	.job .t {
		font-weight: 700;
		font-size: 0.7rem;
		white-space: nowrap;
	}
	.job .q {
		font-size: 0.64rem;
		opacity: 0.9;
		white-space: nowrap;
	}
	.job.new {
		outline: 2px solid var(--aps);
		outline-offset: 1px;
	}
	.job.rem {
		outline: 2px dashed var(--mes);
		outline-offset: 1px;
	}
	.job.late {
		outline: 2px solid var(--bad);
		outline-offset: 1px;
	}
	.job.hl {
		outline: 3px solid #f59e0b;
		outline-offset: 1px;
	}
	.overflow {
		position: absolute;
		background: repeating-linear-gradient(135deg, rgb(220 38 38 / 0.35) 0 5px, rgb(220 38 38 / 0.08) 5px 10px);
		border: 1.5px solid var(--bad);
		border-radius: 4px;
		z-index: 4;
		pointer-events: none;
		animation: fadein 0.6s;
	}
	@keyframes fadein {
		from {
			opacity: 0;
		}
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem 1rem;
		margin-top: 0.45rem;
		color: var(--muted);
		padding-left: var(--lbl);
	}
	.legend i {
		display: inline-block;
		width: 16px;
		height: 10px;
		vertical-align: -1px;
		margin-right: 0.2rem;
		border-radius: 2px;
	}
	.lg-setup {
		background: repeating-linear-gradient(135deg, #cbd5e1 0 3px, #e2e8f0 3px 6px);
	}
	.lg-over {
		background: repeating-linear-gradient(135deg, rgb(220 38 38 / 0.45) 0 3px, rgb(220 38 38 / 0.1) 3px 6px);
		border: 1px solid var(--bad);
	}
	.lg-cap {
		border-left: 2px dashed var(--bad);
		width: 2px !important;
	}
	.lg-shift {
		border-left: 2px solid #0f172a;
		width: 2px !important;
	}
	@media (max-width: 700px) {
		.board {
			--lbl: 74px;
		}
		.dn {
			display: none;
		}
	}
</style>
