<script lang="ts">
	import { SHIFT_MIN, fmtClock } from '#lib/sim/data.ts';
	import { demo } from '#lib/sim/demo.svelte.ts';

	let mes = $derived(demo.mes);
	let started = $derived(!!mes && mes.t > 0);
	let good = $derived(mes ? mes.fas.reduce((s, f) => s + f.done[2], 0) : 0);
	let scrap = $derived(mes ? mes.fas.reduce((s, f) => s + f.scrap, 0) : 0);
	let dist = $derived(mes?.disturbances[mes.disturbances.length - 1] ?? null);
	let ended = $derived(!!mes?.ended);
	const dash = '—';
</script>

<div class="cmp">
	<div class="head"></div>
	<div class="head with">mit MES</div>
	<div class="head without">ohne MES</div>

	<div class="k">Gefertigt</div>
	<div class="with">{started ? `${good} Räder, ${scrap} Ausschuss` : dash}</div>
	<div class="without">{started ? 'unbekannt' : dash}</div>

	<div class="k">Störung</div>
	<div class="with" class:alarm={!!dist}>{dist ? `bekannt seit ${fmtClock(dist.at)}` : started ? 'keine' : dash}</div>
	<div class="without" class:alarm={!!dist}>{dist ? 'unbekannt' : started ? 'keine bekannt' : dash}</div>

	<div class="k">Fertig um</div>
	<div class="with" class:alarm={(demo.prognosis?.end ?? 0) > (mes?.shiftEnd ?? SHIFT_MIN)}>
		{demo.prognosis && started ? `${fmtClock(demo.prognosis.end)} (Prognose)` : dash}
	</div>
	<div class="without">{started ? `${fmtClock(SHIFT_MIN)} (laut Plan)` : dash}</div>

	<div class="k">Infos im ERP</div>
	<div class="with">{started ? 'sofort, laufend' : dash}</div>
	<div class="without">{started ? (ended ? 'morgen früh (Schichtzettel)' : 'erst nach Schichtende') : dash}</div>
</div>

<style>
	.cmp {
		display: grid;
		grid-template-columns: minmax(100px, 0.7fr) 1fr 1fr;
		font-size: 0.88rem;
		border: 1px solid var(--line);
		border-radius: 8px;
		overflow: hidden;
	}
	.cmp > div {
		padding: 0.4rem 0.6rem;
		border-bottom: 1px solid var(--line);
	}
	.head {
		font-size: 0.8rem;
		font-weight: 700;
		background: #f8fafc;
	}
	.head.with {
		color: var(--good);
		background: var(--good-soft);
	}
	.head.without {
		color: var(--muted);
		background: #f1f5f9;
	}
	.k {
		color: var(--muted);
		font-weight: 600;
		font-size: 0.8rem;
	}
	.with {
		background: color-mix(in srgb, var(--good-soft) 40%, white);
		font-weight: 600;
	}
	.without {
		color: var(--muted);
		font-style: italic;
	}
	.with.alarm {
		color: var(--bad);
	}
	.without.alarm {
		color: var(--bad);
		font-weight: 700;
	}
</style>
