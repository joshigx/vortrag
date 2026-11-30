<script lang="ts">
	import { SHIFT_MIN, fmtClock } from '#lib/sim/data.ts';
	import { demo } from '#lib/sim/demo.svelte.ts';
	import { STAGES } from '#lib/sim/mes.ts';

	let mes = $derived(demo.mes);
	let started = $derived(!!mes && mes.t > 0);
	let good = $derived(mes ? mes.fas.reduce((s, f) => s + f.done[2], 0) : 0);
	let scrap = $derived(mes ? mes.fas.reduce((s, f) => s + f.scrap, 0) : 0);
	let finished = $derived(mes ? mes.fas.filter((f) => f.status === 'fertig').length : 0);
	let dist = $derived(mes?.disturbances[mes.disturbances.length - 1] ?? null);
	let ended = $derived(!!mes?.ended);
</script>

<div class="cmp">
	<div class="head"></div>
	<div class="head with">ERP <b>mit</b> MES</div>
	<div class="head without">ERP <b>ohne</b> MES</div>

	<div class="k">Letzte Info aus der Halle</div>
	<div class="with">{started ? (demo.erpLastUpdate !== null ? `${fmtClock(demo.erpLastUpdate)} Uhr (laufend)` : 'laufend') : '—'}</div>
	<div class="without">{started ? '06:00 Uhr (Freigabe)' : '—'}</div>

	<div class="k">Fertigungsaufträge</div>
	<div class="with">{started ? `${finished} fertig, ${mes!.fas.length - finished} offen` : '—'}</div>
	<div class="without">{started ? `Status „freigegeben“ – Fortschritt unbekannt` : '—'}</div>

	<div class="k">Gutmenge / Ausschuss</div>
	<div class="with">{started ? `${good} gut · ${scrap} Ausschuss` : '—'}</div>
	<div class="without">{started ? 'unbekannt (Schichtzettel folgt)' : '—'}</div>

	<div class="k">Störung</div>
	<div class="with" class:alarm={!!dist}>
		{dist ? `${dist.code} ${STAGES.find((s) => s.id === dist.machine)!.short}: bekannt seit ${fmtClock(dist.at)} (sofort)` : started ? 'keine' : '—'}
	</div>
	<div class="without" class:alarm={!!dist}>{dist ? 'unbekannt' : started ? 'keine bekannt' : '—'}</div>

	<div class="k">Erwartetes Schichtende</div>
	<div class="with" class:alarm={(demo.prognosis?.end ?? 0) > mes?.shiftEnd!}>
		{demo.prognosis && started ? `${fmtClock(demo.prognosis.end)} Uhr (Prognose)` : '—'}
	</div>
	<div class="without">{started ? `${fmtClock(SHIFT_MIN)} Uhr (laut Plan)` : '—'}</div>

	<div class="k">Reaktion möglich?</div>
	<div class="with">{started ? (dist ? 'ja – sofort (Überstunden, Umplanen, Kunde informieren)' : 'ja – jederzeit') : '—'}</div>
	<div class="without">
		{started ? (ended ? 'Schichtzettel wird morgen ~08:00 manuell erfasst' : 'erst nach Schichtende, wenn der Schichtzettel erfasst ist') : '—'}
	</div>
</div>

<style>
	.cmp {
		display: grid;
		grid-template-columns: minmax(120px, 0.8fr) 1fr 1fr;
		font-size: 0.84rem;
		border: 1px solid var(--line);
		border-radius: 8px;
		overflow: hidden;
	}
	.cmp > div {
		padding: 0.4rem 0.6rem;
		border-bottom: 1px solid var(--line);
	}
	.head {
		font-size: 0.78rem;
		font-weight: 600;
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
		font-size: 0.78rem;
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
	@media (max-width: 520px) {
		.cmp {
			font-size: 0.76rem;
		}
	}
</style>
