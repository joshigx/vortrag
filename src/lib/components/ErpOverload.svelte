<script lang="ts">
	import { DAY_CAP, setupMin, type ColorId } from '#lib/sim/data.ts';
	import { sortLightToDark, type Plan } from '#lib/sim/planning.ts';

	let { plan }: { plan: Plan } = $props();

	const pct = (min: number) => Math.round((min / DAY_CAP) * 100);
	const daysText = (days: number[]) =>
		days.length === 1 ? `Tag ${days[0]}` : `Tage ${days.slice(0, -1).join(', ')} und ${days[days.length - 1]}`;

	/** Rüstzeit, wenn die Aufträge desselben Tages von hell nach dunkel lackiert würden */
	function setupLightToDark(jobs: Plan['byDay'][number]) {
		let color: ColorId | null = null;
		let sum = 0;
		for (const j of sortLightToDark(jobs.map((s) => s.job))) {
			sum += setupMin(color, j.color);
			color = j.color;
		}
		return sum;
	}

	let rows = $derived(
		plan.byDay.map((slots, i) => {
			const proc = slots.reduce((s, x) => s + (x.end - x.start), 0);
			const setup = slots.reduce((s, x) => s + x.setup, 0);
			return { day: i + 1, proc, setup, load: proc + setup, sorted: proc + setupLightToDark(slots) };
		})
	);
	let week = $derived({
		proc: rows.reduce((s, r) => s + r.proc, 0),
		setup: rows.reduce((s, r) => s + r.setup, 0),
		load: rows.reduce((s, r) => s + r.load, 0),
		sorted: rows.reduce((s, r) => s + r.sorted, 0)
	});
	/** überlastet, aber mit besserer Farbfolge machbar */
	let fixBySequence = $derived(rows.filter((r) => r.load > DAY_CAP && r.sorted <= DAY_CAP).map((r) => r.day));
	/** auch mit bester Farbfolge überlastet */
	let fixByNetwork = $derived(rows.filter((r) => r.sorted > DAY_CAP).map((r) => r.day));
	let worst = $derived(rows.find((r) => r.day === fixByNetwork[0]));
</script>

<section class="why">
	<h4>Warum ist der Plan überlastet?</h4>
	<p class="lead">
		Die Lackieranlage schafft {DAY_CAP} min pro Tag. Über die Woche reicht das fast ({pct(week.load / rows.length)} %), die
		Kapazität ist nur <b>falsch verteilt</b> und geht <b>beim Rüsten verloren</b>.
	</p>

	<ol class="causes">
		<li>
			<b>Nacheinander statt gleichzeitig.</b> Material, Termine und Kapazität werden einzeln gerechnet. Die Kapazität kommt zuletzt
			und wird nur angezeigt, nicht ausgeglichen.
		</li>
		<li>
			<b>Kapazität gilt als unbegrenzt.</b> Jeder Auftrag wird mit fester Durchlaufzeit auf seinen Liefertag gelegt, egal was dort
			schon liegt.
		</li>
		<li>
			<b>Reihenfolge = Auftragseingang.</b> Dunkel → hell kostet 60 min Reinigung, hell → dunkel nur 15 min. Das ERP berücksichtigt
			das nicht.
		</li>
		<li>
			<b>Zusage nur gegen das eigene Lager.</b> Andere Werke, Lager und Lieferanten sieht das ERP nicht.
		</li>
	</ol>

	<div class="scroll-x">
		<table>
			<thead>
				<tr>
					<th>Lackieranlage</th>
					<th class="num">Bearbeiten (min)</th>
					<th class="num">Rüsten (min)</th>
					<th class="num">Last im ERP</th>
					<th class="num">Last bei hell → dunkel</th>
				</tr>
			</thead>
			<tbody>
				{#each rows as r (r.day)}
					<tr>
						<td>Tag {r.day}</td>
						<td class="num">{r.proc}</td>
						<td class="num">{r.setup}</td>
						<td class="num" class:over={r.load > DAY_CAP}>{pct(r.load)} %</td>
						<td class="num" class:over={r.sorted > DAY_CAP} class:ok={r.load > DAY_CAP && r.sorted <= DAY_CAP}>
							{pct(r.sorted)} %
						</td>
					</tr>
				{/each}
			</tbody>
			<tfoot>
				<tr>
					<td>Woche</td>
					<td class="num">{week.proc}</td>
					<td class="num">{week.setup}</td>
					<td class="num">{pct(week.load / rows.length)} %</td>
					<td class="num">{pct(week.sorted / rows.length)} %</td>
				</tr>
			</tfoot>
		</table>
	</div>

	<div class="levers">
		{#if fixBySequence.length}
			<p>
				<span class="tag good">Optimierung</span>
				<b>{daysText(fixBySequence)}:</b> Eine bessere Farbfolge reicht, die Überlast verschwindet.
			</p>
		{/if}
		{#if worst}
			<p>
				<span class="tag" style="background: var(--aps-soft); color: var(--aps)">Netzwerk</span>
				<b>{daysText(fixByNetwork)}:</b> Selbst mit bester Farbfolge {pct(worst.sorted)} %. Die Vortage sind voll, helfen kann nur
				Ware aus anderen Lagern und Werken.
			</p>
		{/if}
	</div>

	<p class="claim">Das ERP rechnet aus, <i>was wann</i> gebraucht wird. Das APS rechnet aus, <i>ob und wie</i> es machbar ist.</p>
</section>

<style>
	.why {
		margin-top: 1rem;
		border: 1px solid var(--line);
		border-left: 4px solid var(--erp);
		border-radius: 0 8px 8px 0;
		background: color-mix(in srgb, var(--erp-soft) 45%, white);
		padding: 0.8rem 1rem;
		font-size: 0.9rem;
	}
	h4 {
		font-size: 0.98rem;
		color: var(--erp);
	}
	.lead {
		margin: 0.35rem 0 0.6rem;
	}
	.causes {
		margin: 0 0 0.8rem;
		padding-left: 1.3rem;
		display: grid;
		gap: 0.3rem;
	}
	table {
		background: #fff;
		border: 1px solid var(--line);
		font-size: 0.84rem;
	}
	tfoot td {
		font-weight: 700;
		border-bottom: none;
		background: #f8fafc;
	}
	td.over {
		color: var(--bad);
		font-weight: 700;
	}
	td.ok {
		color: var(--good);
		font-weight: 700;
	}
	.levers {
		margin-top: 0.7rem;
		display: grid;
		gap: 0.3rem;
	}
	.levers p {
		margin: 0;
	}
	.levers .tag {
		margin-right: 0.3rem;
	}
	.claim {
		margin: 0.8rem 0 0;
		padding-top: 0.6rem;
		border-top: 1px solid var(--line);
		font-weight: 600;
		color: var(--ink-2);
	}
</style>
