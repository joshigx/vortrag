<script lang="ts">
	import { COLORS, SHIFT_MIN, fmtClock } from '#lib/sim/data.ts';
	import { demo } from '#lib/sim/demo.svelte.ts';
	import { STAGES, type Segment } from '#lib/sim/mes.ts';

	let mes = $derived(demo.mes!);
	let maxMin = $derived(
		Math.max(540, Math.ceil(((demo.prognosis?.end ?? 0) + 20) / 60) * 60, Math.ceil((mes.shiftEnd + 20) / 60) * 60)
	);
	const pct = (m: number) => `${(m / maxMin) * 100}%`;
	let hours = $derived(Array.from({ length: Math.floor(maxMin / 60) + 1 }, (_, i) => i * 60));

	function fill(s: Segment) {
		if (s.kind === 'down') return 'repeating-linear-gradient(45deg, #dc2626 0 5px, #fde047 5px 10px)';
		if (s.kind === 'setup') return 'repeating-linear-gradient(135deg, #94a3b8 0 3px, #e2e8f0 3px 6px)';
		return s.color ? COLORS[s.color].hex : '#94a3b8';
	}
	let futureSegs = $derived(
		(demo.prognosis?.segments ?? []).map((segs) => segs.filter((s) => s.end > mes.t + 0.5))
	);
</script>

<div class="gantt">
	<div class="axis">
		<div class="lbl"></div>
		<div class="ticks">
			{#each hours as h (h)}
				<span style:left={pct(h)}>{fmtClock(h)}</span>
			{/each}
		</div>
	</div>
	{#each STAGES as st, i (st.id)}
		{@const m = mes.machines[i]}
		<div class="row">
			<div class="lbl">
				<b>{st.short}</b>
				<span class="muted">{st.name.split(' ').pop()}</span>
			</div>
			<div class="lane">
				{#each hours as h (h)}
					<div class="grid" style:left={pct(h)}></div>
				{/each}
				<!-- Soll (Plan bei Freigabe) -->
				{#each demo.soll[i] ?? [] as s, k (k)}
					<div
						class="seg soll"
						style:left={pct(s.start)}
						style:width={pct(Math.max(0.5, s.end - s.start))}
						style:--f={fill(s)}
						title={`Soll ${s.kind === 'setup' ? 'Rüsten' : s.fa} ${fmtClock(s.start)}–${fmtClock(s.end)}`}
					></div>
				{/each}
				<!-- Ist -->
				{#each m.segments as s, k (k)}
					<div
						class="seg ist"
						class:down={s.kind === 'down'}
						style:left={pct(s.start)}
						style:width={pct(Math.max(0.5, s.end - s.start))}
						style:background={fill(s)}
						title={`Ist ${s.kind === 'down' ? 'Störung' : s.kind === 'setup' ? 'Rüsten' : s.fa} ${fmtClock(s.start)}–${fmtClock(s.end)}`}
					></div>
				{/each}
				<!-- Prognose -->
				{#each futureSegs[i] ?? [] as s, k (k)}
					{@const start = Math.max(s.start, mes.t)}
					<div
						class="seg prog"
						class:down={s.kind === 'down'}
						style:left={pct(start)}
						style:width={pct(Math.max(0.5, s.end - start))}
						style:background={fill(s)}
					></div>
				{/each}
			</div>
		</div>
	{/each}
	<div class="overlay">
		<div class="lbl"></div>
		<div class="ov">
			<div class="vline shift" style:left={pct(SHIFT_MIN)}><span>Schichtende</span></div>
			{#if mes.shiftEnd > SHIFT_MIN}
				<div class="vline ot" style:left={pct(mes.shiftEnd)}><span>+{mes.shiftEnd - SHIFT_MIN} min</span></div>
			{/if}
			<div class="vline now" style:left={pct(mes.t)}><span>{fmtClock(mes.t)}</span></div>
		</div>
	</div>
	<div class="legend small muted">
		<span><i class="l-soll"></i>Soll (Plan bei Freigabe)</span>
		<span><i class="l-ist"></i>Ist (erfasst)</span>
		<span><i class="l-prog"></i>Prognose</span>
		<span><i class="l-setup"></i>Rüsten</span>
		<span><i class="l-down"></i>Störung</span>
	</div>
</div>

<style>
	.gantt {
		--lbl: 92px;
		position: relative;
		font-size: 0.78rem;
	}
	.axis,
	.row,
	.overlay {
		display: flex;
	}
	.lbl {
		width: var(--lbl);
		flex-shrink: 0;
		display: flex;
		flex-direction: column;
		justify-content: center;
		line-height: 1.15;
	}
	.lbl .muted {
		font-size: 0.7rem;
	}
	.ticks {
		position: relative;
		flex: 1;
		height: 18px;
		color: var(--muted);
		font-size: 0.68rem;
	}
	.ticks span {
		position: absolute;
		transform: translateX(-50%);
	}
	.lane {
		position: relative;
		flex: 1;
		height: 54px;
		border-bottom: 1px solid var(--line);
		background: #fff;
	}
	.row:first-of-type .lane {
		border-top: 1px solid var(--line);
	}
	.grid {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 1px;
		background: rgb(148 163 184 / 0.18);
	}
	.seg {
		position: absolute;
		border-radius: 2px;
	}
	.seg.soll {
		top: 4px;
		height: 10px;
		background: var(--f);
		opacity: 0.5;
		border: 1px solid #334155;
	}
	.seg.ist {
		top: 18px;
		height: 26px;
		border: 1px solid rgb(0 0 0 / 0.25);
	}
	.seg.ist.down {
		animation: blink 0.8s infinite alternate;
		z-index: 1;
	}
	@keyframes blink {
		to {
			opacity: 0.6;
		}
	}
	.seg.prog {
		top: 18px;
		height: 26px;
		opacity: 0.35;
		border: 1px dashed #0f172a;
	}
	.overlay {
		position: absolute;
		top: 18px;
		bottom: 26px;
		left: 0;
		right: 0;
		pointer-events: none;
	}
	.ov {
		position: relative;
		flex: 1;
	}
	.vline {
		position: absolute;
		top: 0;
		bottom: 0;
		border-left: 2px solid;
	}
	.vline span {
		position: absolute;
		bottom: -16px;
		left: 3px;
		font-size: 0.66rem;
		font-weight: 700;
		white-space: nowrap;
	}
	.vline.now {
		border-color: var(--mes);
	}
	.vline.now span {
		color: #fff;
		background: var(--mes);
		border-radius: 3px;
		padding: 0 3px;
		top: -17px;
		bottom: auto;
		transform: translateX(-50%);
		left: 0;
	}
	.vline.shift {
		border-color: #0f172a;
	}
	.vline.ot {
		border-color: var(--warn);
		border-left-style: dashed;
	}
	.vline.ot span {
		color: var(--warn);
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem 1rem;
		margin-top: 1.2rem;
		padding-left: var(--lbl);
	}
	.legend i {
		display: inline-block;
		width: 16px;
		height: 10px;
		margin-right: 0.25rem;
		vertical-align: -1px;
		border-radius: 2px;
	}
	.l-soll {
		background: rgb(37 99 235 / 0.5);
		border: 1px solid #334155;
	}
	.l-ist {
		background: #2563eb;
	}
	.l-prog {
		background: rgb(37 99 235 / 0.35);
		border: 1px dashed #0f172a;
	}
	.l-setup {
		background: repeating-linear-gradient(135deg, #94a3b8 0 3px, #e2e8f0 3px 6px);
	}
	.l-down {
		background: repeating-linear-gradient(45deg, #dc2626 0 3px, #fde047 3px 6px);
	}
	@media (max-width: 700px) {
		.gantt {
			--lbl: 64px;
		}
		.lbl .muted {
			display: none;
		}
	}
</style>
